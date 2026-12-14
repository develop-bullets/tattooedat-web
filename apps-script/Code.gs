/**
 * 타투드앳 함께하기 신청서 받기 (구글 앱스 스크립트 웹 앱)
 *
 * 하는 일
 *  1. 사이트의 신청서가 보낸 내용을 확인합니다 (필수 항목, 길이, 형식, 동의).
 *  2. 비공개 구글 스프레드시트에 한 줄로 적습니다.
 *  3. 알림 메일을 보냅니다. 메일에는 활동명과 시트 링크만 담습니다 (연락처 등 개인정보는 넣지 않음).
 *
 * 설정 (코드에 적지 않습니다)
 *  프로젝트 설정 > 스크립트 속성에 아래 두 값을 넣습니다.
 *   - SHEET_ID      : 신청서를 적을 스프레드시트의 ID
 *   - NOTIFY_EMAIL  : 알림을 받을 이메일 주소
 *   - SHEET_NAME    : (선택) 탭 이름. 비우면 "신청서"
 *
 * 자세한 배포 방법은 docs/SETUP.md 를 보세요.
 */

var CONSENT_VERSION = '2026-12-14';

// 사이트 신청서의 항목 이름 → 시트 머리글. 순서대로 열이 만들어집니다.
var FIELDS = [
  ['applicant_type', '신청 유형'],
  ['artist_name', '활동명'],
  ['intro', '한 줄 소개'],
  ['country', '국가'],
  ['city', '도시'],
  ['studio_name', '샵 이름'],
  ['studio_address', '샵 상세 주소'],
  ['instagram', '인스타그램 계정'],
  ['channels', '상담 받는 곳'],
  ['booking_status', '상담 여부'],
  ['resume_when', '다시 상담 받는 시기'],
  ['kakao_link', '카카오톡 오픈채팅 링크'],
  ['other_links', '그 밖의 상담 링크'],
  ['hours', '운영 시간'],
  ['languages', '상담 가능 언어'],
  ['styles', '주 장르'],
  ['favorite_posts', '꼭 싣고 싶은 작품'],
  ['since_year', '활동 시작 연도'],
  ['awards', '수상 · 경력 · 전시'],
  ['story', '이야기'],
  ['contact_name', '담당자 이름'],
  ['email', '이메일'],
  ['phone', '휴대폰'],
  ['agree_privacy', '필수 항목 동의'],
  ['agree_optional', '선택 항목 동의'],
  ['agree_photos', '사진 사용 동의'],
  ['agree_terms', '이용약관 동의'],
  ['agree_age', '만 19세 이상'],
  ['consent_version', '동의 문구 버전']
];

// 선택 동의가 없으면 저장하지 않는 항목 (사이트의 join.js OPTIONAL 과 같아야 합니다)
var OPTIONAL = ['studio_name', 'studio_address', 'resume_when', 'other_links', 'hours', 'languages', 'favorite_posts', 'awards', 'story'];

var REQUIRED = ['applicant_type', 'artist_name', 'intro', 'country', 'city', 'instagram', 'channels',
  'booking_status', 'styles', 'since_year', 'contact_name', 'email', 'phone'];

var REQUIRED_CONSENTS = ['agree_privacy', 'agree_photos', 'agree_terms', 'agree_age'];

// 항목별 최대 길이 (사이트의 maxlength 와 같음)
var MAX = {
  applicant_type: 20, artist_name: 40, intro: 40, country: 40, city: 60, studio_name: 60,
  studio_address: 120, instagram: 30, channels: 200, booking_status: 20, resume_when: 60, kakao_link: 200,
  other_links: 300, hours: 100, languages: 200, styles: 300, favorite_posts: 400, since_year: 4,
  awards: 300, story: 2000, contact_name: 40, email: 120, phone: 30
};

var HEAD_EXTRA = ['받은 시각', '상태'];

// 너무 많은 신청이 한꺼번에 들어오는 것을 막는 한도
var LIMIT_PER_10_MIN = 30;

function doGet() {
  return json_({ ok: true, service: 'tattooedat-join' });
}

function doPost(e) {
  try {
    var p = (e && e.parameter) || {};

    // 자동 입력 방지용 숨은 칸: 사람이 채울 일이 없으므로, 채워져 있으면 저장하지 않고 성공처럼 답합니다.
    if (str_(p.website)) return json_({ ok: true });

    var problem = validate_(p);
    if (problem) return json_({ ok: false, message: problem });

    var cache = CacheService.getScriptCache();
    var count = Number(cache.get('rate') || 0);
    if (count >= LIMIT_PER_10_MIN) {
      return json_({ ok: false, message: '지금 신청이 몰리고 있습니다. 잠시 뒤 다시 보내 주세요.' });
    }

    // 같은 이메일로 10분 안에 다시 보낸 경우 한 번만 저장합니다.
    var dupKey = 'dup:' + Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, str_(p.email).toLowerCase()));
    if (cache.get(dupKey)) return json_({ ok: true });

    var props = PropertiesService.getScriptProperties();
    var sheetId = props.getProperty('SHEET_ID');
    if (!sheetId) return json_({ ok: false, message: '신청서를 받을 준비가 아직 끝나지 않았습니다. 잠시 뒤 다시 보내 주세요.' });

    var optionalOk = p.agree_optional === 'yes';
    var row = [new Date(), '새 신청'];
    FIELDS.forEach(function (f) {
      var key = f[0];
      var v = str_(p[key]);
      if (!optionalOk && OPTIONAL.indexOf(key) !== -1) v = '';
      if (key === 'consent_version') v = CONSENT_VERSION;
      if (key.indexOf('agree_') === 0) v = p[key] === 'yes' ? '동의' : '';
      row.push(safeCell_(v));
    });

    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var ss = SpreadsheetApp.openById(sheetId);
      var name = props.getProperty('SHEET_NAME') || '신청서';
      var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(HEAD_EXTRA.concat(FIELDS.map(function (f) { return f[1]; })));
        sheet.setFrozenRows(1);
      }
      sheet.appendRow(row);
    } finally {
      lock.releaseLock();
    }

    cache.put('rate', String(count + 1), 600);
    cache.put(dupKey, '1', 600);

    notify_(props, sheetId, str_(p.artist_name));
    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, message: '신청서를 보내지 못했습니다. 잠시 뒤 다시 보내 주세요.' });
  }
}

function validate_(p) {
  for (var i = 0; i < REQUIRED.length; i++) {
    if (!str_(p[REQUIRED[i]])) return '필수 항목을 모두 채워 주세요.';
  }
  for (var j = 0; j < REQUIRED_CONSENTS.length; j++) {
    if (p[REQUIRED_CONSENTS[j]] !== 'yes') return '필수 동의 항목에 모두 동의해 주세요.';
  }
  for (var k in MAX) {
    if (str_(p[k]).length > MAX[k]) return '글자 수가 너무 많은 항목이 있습니다.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str_(p.email))) return '이메일 주소를 확인해 주세요.';
  if (!/^[0-9+\-\s()]{7,30}$/.test(str_(p.phone))) return '휴대폰 번호를 확인해 주세요.';
  if (!/^[0-9]{4}$/.test(str_(p.since_year))) return '활동 시작 연도를 네 자리 숫자로 적어 주세요.';
  if (!/^[A-Za-z0-9._]{1,30}$/.test(str_(p.instagram).replace(/^@/, ''))) return '인스타그램 계정 이름을 확인해 주세요.';
  if (str_(p.channels).indexOf('카카오톡') !== -1) {
    var k2 = str_(p.kakao_link);
    if (!k2 || !/kakao/i.test(k2)) return '카카오톡 오픈채팅 링크를 적어 주세요.';
  }
  return '';
}

function notify_(props, sheetId, artistName) {
  var to = props.getProperty('NOTIFY_EMAIL');
  if (!to) return;
  var url = 'https://docs.google.com/spreadsheets/d/' + sheetId + '/edit';
  var name = artistName.replace(/[\r\n]+/g, ' ').slice(0, 40);
  try {
    MailApp.sendEmail({
      to: to,
      subject: '[타투드앳] 새 함께하기 신청: ' + name,
      body: '새 함께하기 신청이 들어왔습니다.\n\n활동명: ' + name + '\n\n자세한 내용은 신청서 시트에서 확인해 주세요.\n' + url + '\n'
    });
  } catch (err) {
    console.error(err); // 메일이 실패해도 신청서는 이미 저장되었습니다.
  }
}

function str_(v) {
  return v == null ? '' : String(v).trim();
}

// 시트에서 수식으로 실행되지 않도록 =, +, -, @ 등으로 시작하면 앞에 ' 를 붙입니다.
function safeCell_(v) {
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
