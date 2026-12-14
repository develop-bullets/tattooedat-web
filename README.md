# 타투드앳 (TattooedAt) 웹사이트

www.tattooedat.com 의 정적 사이트입니다. 깃헙 페이지가 Jekyll 로 그대로 빌드합니다. 따로 서버는 없습니다.

## 페이지

| 주소 | 내용 | 파일 |
|---|---|---|
| `/` | 오픈 첫 화면 | `index.html`, `_includes/home/`, `_sass/home/` |
| `/join/` | 함께하기 신청서 (오류·완료 화면 포함) | `join.html`, `_includes/join/`, `_sass/_join.scss`, `assets/js/join.js` |
| `/example/` | 타투이스트 페이지 예시 | `example.html`, `_includes/example/`, `_sass/_example.scss`, `_data/example.yml`(작품·작업실 사진 목록), `assets/img/example/` |
| `/terms/` | 이용약관 (초안) | `terms.html`, `_includes/legal/`, `_sass/_legal.scss` |
| `/privacy/` | 개인정보처리방침 (초안) | `privacy.html` |

공통 색·간격·부품은 `_sass/_tokens.scss`, `_sass/_components.scss`, 머리글·바닥글은 `_includes/header.html`, `_includes/footer.html`에 있습니다. 디자인 원본은 Figma 파일 `QbRXOVcsTEi4OuFxG9K9so`입니다.

신청서 미리보기: `/join/?state=error`(빈 칸 오류 화면), `/join/?state=done`(완료 화면). 이때는 실제로 보내지 않습니다.

## 내 컴퓨터에서 보기

Ruby 와 Bundler 가 필요합니다.

```sh
bundle config set --local path vendor/bundle
bundle install
bundle exec jekyll serve
```

`http://localhost:4000` 에서 열립니다.

## 신청서와 도메인

- 신청서는 `apps-script/Code.gs`(구글 앱스 스크립트)가 받아 비공개 스프레드시트에 적습니다. 받는 주소는 `_config.yml`의 `join_endpoint` 한 곳에만 적습니다.
- 배포, 깃헙 페이지 켜기, 가비아 DNS 연결은 [docs/SETUP.md](docs/SETUP.md)를 보세요.

## 지켜야 할 것

- 저장소에 비밀번호, 시트 ID, 개인 연락처, 신청서 내용을 올리지 않습니다.
- 깃헙 페이지의 Jekyll 3 / Ruby Sass 를 씁니다. Sass 에서 `min()`·`max()`·`:has()`를 쓰지 않고, `clamp()` 안의 계산은 `calc()`로 감쌉니다.
- 화면 너비 기준: 1024 이상은 데스크톱 배치, 그 아래(태블릿 768 포함)는 모바일 배치입니다.
