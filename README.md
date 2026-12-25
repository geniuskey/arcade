# ARCADE

브라우저에서 바로 실행되는 22개의 미니게임 컬렉션입니다. 설치나 빌드 없이 게임을 선택해 플레이할 수 있으며, 키보드와 터치 조작을 모두 지원합니다.

![밤의 오락실 옥상에 선 ARCADE 간판과 게임 기계들](og.jpg)

## 주요 기능

- 층마다 장르가 다른 8층짜리 오락실 건물. 승강기 버튼으로 층을 오가고, 기계를 누르면 게임이 시작됨
- 게임마다 별 3개씩 총 66개 수집. 모은 별만큼 옥상 간판의 전구 66개가 켜짐
- 이름·장르·키워드 검색과 `둘이서`, `찜`, `안 해 본 게임` 모아 보기 (`/` 키로 열기)
- 최근에 한 게임 이어서 하기, 아직 안 해 본 게임부터 골라 주는 뽑기 기계
- 하루에 게임 세 개를 하면 채워지는 오늘의 도장
- 방향키로 기계 사이 이동, 움직임 줄이기 설정 지원
- 데스크톱, 태블릿, 휴대폰에 맞춘 배치
- 게임별 픽셀 아트 표지와 한국어 조작 안내
- 모바일 방향키·액션 버튼과 터치 햅틱 피드백
- 최고 점수, 세이브, 설정 등을 브라우저 `localStorage`에 보관

## 로컬 실행

별도의 패키지 설치나 빌드 과정은 필요하지 않습니다.

```bash
python -m http.server 8765
```

브라우저에서 [http://localhost:8765](http://localhost:8765)을 열면 됩니다.

## 게임 목록

| 층 | 게임 | 플레이 방식 |
| --- | --- | --- |
| 7F 우주 | Nebula Run | 1인 탄막 돌파 슈팅 |
| 7F 우주 | Black Hole Eater | 1인 중력 성장 액션 |
| 7F 우주 | Meteor Defense | 1인 운석 되던지기 방어 액션 |
| 6F 하늘 | Galaxy Jump | 1인 중력 플랫폼 액션 |
| 6F 하늘 | Infinite Stairs | 1인 등반 리듬 액션 |
| 6F 하늘 | Cosmic Snake | 1인 고리 그리기 액션 |
| 5F 퍼즐 | Cosmic 2048 | 1인 합치기 퍼즐 원정 |
| 5F 퍼즐 | Cosmic Othello | 1인 오셀로 모험 / 2인 대국 |
| 5F 퍼즐 | Nova Stack | 1인 블록 대결 모험 |
| 4F 난투 | Safe Zone Scramble | 1인 탈출 액션 / 최대 4인 자리 쟁탈 (2인 대전) |
| 4F 난투 | Tile Fall | 1인 액션 어드벤처 / 최대 4인 난투 (2인 대전) |
| 4F 난투 | Bomb Survival | 1인 탈출 액션 / 최대 4인 난투 (2인 대전) |
| 3F 스포츠 | Cute Volleyball | 1인 해변 대회 / 2인 대전·협동 |
| 3F 스포츠 | Glow Hockey | 1인 리그 모험 / 2인 대전 |
| 2F 대포 | Tank Survival | 1인 로그라이트 전차 액션 |
| 2F 대포 | Save the Island | 1인 해전 액션 어드벤처 |
| 2F 대포 | Defend the Island | 1인 물때 타워 디펜스 |
| 1F 레이싱 | City Race | 1인 야간 배달 드라이빙 어드벤처 |
| 1F 레이싱 | Offroad Racing | 1인 시즌 레이싱 / 2인 화면 분할 |
| B1 탈출 | Prison Life | 1인칭 잠입 어드벤처 |
| B1 탈출 | Mine Escape | 1인 탈출 액션 |
| B1 탈출 | Rio Horror School | 1인 호러 어드벤처 |

## 조작

- 각 게임의 시작 화면에서 상세 조작법을 확인할 수 있습니다.
- 일반적으로 방향키 또는 `WASD`를 사용합니다.
- 액션 게임은 `Space`, `Enter`, 마우스 또는 터치를 사용합니다.
- 모바일에서는 게임에 맞는 방향키와 액션 버튼이 자동으로 표시됩니다.

## 프로젝트 구조

```text
arcade/
├─ index.html                 # 홈: 층과 기계 목록
├─ favicon.ico, icon.png      # 홈의 탭 아이콘(16·32px)과 홈 화면 아이콘(192px)
├─ og.jpg                     # 링크 공유용 대표 이미지
├─ arcade-storage.js          # 기록·설정 저장과 저장 불가 시 메모리 처리
├─ mobile-arcade.js           # 공통 모바일 조작 도우미
├─ assets/home/               # 홈의 그림(art.js), 동작(home.js), 모양(home.css), 캐릭터 시트(cast.webp)
├─ assets/arcade/             # 공통 시작 화면, 게임별 도전 목표와 배경
├─ assets/thumbnails/         # 게임별 WebP 썸네일
└─ <game-name>/               # 각 게임의 독립 실행 파일(index.html)과 전용 아이콘(favicon.ico, icon.png), 공유 이미지(og.jpg)
```

각 게임은 독립적인 HTML 페이지로 실행됩니다. 공통 시작 화면을 사용하는 게임의 조작 안내와 별 도전 목표는 `assets/arcade/games.js`에서 관리합니다. 게임에서 목표를 달성하면 `ArcadePlay.award(0)`부터 `ArcadePlay.award(2)`까지 해당하는 번호로 별을 기록합니다.

홈의 건물과 기계는 이미지가 아니라 `assets/home/art.js`가 화면 크기에 맞춰 그립니다. 게임을 추가하려면 `index.html`에서 알맞은 층에 `<li class="cab">` 하나를 넣으면 됩니다. `big`은 큰 기계, `open`은 오른쪽에 캐릭터가 설 자리를 비우는 표시이고, `data-words`에는 검색어를 적습니다. 기계 옆에 서는 캐릭터는 `assets/home/home.js`의 `GUESTS`에서 정합니다.
