# ARCADE

브라우저에서 바로 실행되는 22개의 미니게임 컬렉션입니다. 설치나 빌드 없이 게임을 선택해 플레이할 수 있으며, 키보드와 터치 조작을 모두 지원합니다.

![Nebula Run thumbnail](assets/thumbnails/run.webp)

## 주요 기능

- 게임별 픽셀 아트 표지와 한국어 조작 안내
- 게임마다 별 3개씩 총 66개 수집, 카탈로그에서 게임별 달성도 확인
- 이름과 장르 검색, 장르별 필터링
- 즐겨찾기 저장 및 `All` 목록에서 우선 정렬
- 최근 플레이한 게임 빠른 실행
- 검색·필터 결과에서 랜덤 게임 실행과 일일 탐험 미션
- 데스크톱 4열, 모바일 2열 반응형 카탈로그
- 모바일 방향키·액션 버튼과 터치 햅틱 피드백
- 최고 점수, 세이브, 설정 등을 브라우저 `localStorage`에 보관

## 로컬 실행

별도의 패키지 설치나 빌드 과정은 필요하지 않습니다.

```bash
python -m http.server 8765
```

브라우저에서 [http://localhost:8765](http://localhost:8765)을 열면 됩니다.

## 게임 목록

| 분류 | 게임 | 플레이 방식 |
| --- | --- | --- |
| 전략·퍼즐 | Cosmic Othello | 1인 오셀로 모험 / 2인 대국 |
| 전략·퍼즐 | Cosmic 2048 | 1인 합치기 퍼즐 원정 |
| 전략·퍼즐 | Cosmic Tetris | 1인 블록 대결 모험 |
| 아케이드 | Nebula Run | 1인 탄막 돌파 슈팅 |
| 아케이드 | Black Hole Eater | 1인 중력 성장 액션 |
| 아케이드 | Meteor Defense | 1인 운석 되던지기 방어 액션 |
| 아케이드 | Galaxy Jump | 1인 중력 플랫폼 액션 |
| 아케이드 | Cosmic Snake | 1인 고리 그리기 액션 |
| 아케이드 | Infinite Stairs | 1인 등반 리듬 액션 |
| 레이싱 | City Race | 1인 야간 배달 드라이빙 어드벤처 |
| 레이싱 | Offroad Racing | 1인 시즌 레이싱 / 2인 화면 분할 |
| 어드벤처·생존 | Mine Escape | 1인 탈출 액션 |
| 어드벤처·생존 | Rio Horror School | 1인 호러 어드벤처 |
| 어드벤처·생존 | Tank Survival | 1인 로그라이트 전차 액션 |
| 어드벤처·생존 | Prison Life | 1인칭 잠입 어드벤처 |
| 어드벤처·생존 | Defend the Island | 1인 물때 타워 디펜스 |
| 어드벤처·생존 | Save the Island | 1인 해전 액션 어드벤처 |
| 멀티플레이 | Cute Volleyball | 1인 해변 대회 / 2인 대전·협동 |
| 멀티플레이 | Bomb Survival | 1인 탈출 액션 / 최대 4인 난투 (2인 대전) |
| 멀티플레이 | Safe Zone Scramble | 1인 탈출 액션 / 최대 4인 자리 쟁탈 (2인 대전) |
| 멀티플레이 | Tile Fall Survival | 1인 액션 어드벤처 / 최대 4인 난투 (2인 대전) |
| 멀티플레이 | Glow Hockey | 1인 리그 모험 / 2인 대전 |

## 조작

- 각 게임의 시작 화면에서 상세 조작법을 확인할 수 있습니다.
- 일반적으로 방향키 또는 `WASD`를 사용합니다.
- 액션 게임은 `Space`, `Enter`, 마우스 또는 터치를 사용합니다.
- 모바일에서는 게임에 맞는 방향키와 액션 버튼이 자동으로 표시됩니다.

## 프로젝트 구조

```text
arcade/
├─ index.html                 # 게임 포털
├─ arcade-storage.js          # 기록·설정 저장과 저장 불가 시 메모리 처리
├─ mobile-arcade.js           # 공통 모바일 조작 도우미
├─ assets/arcade/             # 공통 시작 화면, 게임별 도전 목표와 배경
├─ assets/thumbnails/         # 게임별 WebP 썸네일
└─ <game-name>/index.html     # 각 게임의 독립 실행 파일
```

각 게임은 독립적인 HTML 페이지로 실행됩니다. 공통 시작 화면을 사용하는 게임의 조작 안내와 별 도전 목표는 `assets/arcade/games.js`에서 관리합니다. 게임에서 목표를 달성하면 `ArcadePlay.award(0)`부터 `ArcadePlay.award(2)`까지 해당하는 번호로 별을 기록합니다.

