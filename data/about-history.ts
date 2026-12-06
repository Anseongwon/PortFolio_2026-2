// 주요 학습 이력은 시간순으로 정리합니다.
export const journeyItems = [
  {
    year: "2022",
    title: "대학 입학",
    summary: "중부대학교 정보보호학과",
    details: ["정보보호 전공 시작", "SCP 동아리 활동", "C 언어와 Python 기초 학습"],
    technologies: ["C", "Python", "Security"],
  },
  {
    year: "2023",
    title: "휴학 시작",
    summary: "경험을 돌아보고 방향을 정리",
    details: ["3년간의 휴학 시작", "기초 학습 내용 복습", "진로와 학습 방향 탐색"],
    technologies: ["Review", "Planning"],
  },
  {
    year: "2024–2025",
    title: "기초 다지기",
    summary: "복학과 새로운 학습을 준비",
    details: ["웹과 보안 분야에 대한 관심 구체화", "개발 학습 계획 정리", "복학 이후의 목표 설정"],
    technologies: ["Web", "Security"],
  },
  {
    year: "2026",
    title: "개발과 보안 학습",
    summary: "기초부터 프로젝트까지",
    details: [
      "Linux, 네트워크, 운영체제 학습",
      "HTML, CSS, JavaScript 기반 웹 개발",
      "React, Next.js, MongoDB 프로젝트 구현",
      "GitHub와 알고리즘 학습",
    ],
    technologies: ["Next.js", "React", "MongoDB", "Linux", "Network", "GitHub"],
  },
] as const;

// 작업 기록은 YYYY-MM 형식으로 추가하면 최근 4건이 표시됩니다.
const updates = [
  { date: "2026-10", text: "Next.js와 MongoDB를 활용한 포트폴리오 개선" },
  { date: "2026-10", text: "방명록 메시지·답장·투표 데이터 영구 저장 구현" },
  { date: "2026-10", text: "중고 거래 웹사이트 팀 프로젝트 진행" },
  { date: "2026-06", text: "NeoCore AI 팀 프로젝트 완성" },
] as const;

export const recentUpdates = [...updates]
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, 4);
