/**
 * 까마귀사자 4계절 보스전 인트로 대화 스크립트 & 에필로그
 */

export const STAGE_DIALOGUES = {
  stage1_spring: {
    bossPortrait: './assets/images/boss_spring.png',
    bossName: '꽃바람의 수호령',
    lines: [
      {
        side: 'ally',
        role: 'crow',
        speaker: '까마귀',
        portrait: './assets/images/crow_partner.png',
        text: '사자 형님, 벚꽃 정원의 기운이 어지럽소! 사계절의 균열이 여기서부터 번지고 있소.',
      },
      {
        side: 'boss',
        role: 'boss',
        speaker: '꽃바람의 수호령',
        portrait: './assets/images/boss_spring.png',
        text: '어리석은 침입자들아… 계절을 되돌리려 한다면 만개한 꽃비 속에 잠들게 해주마!',
      },
      {
        side: 'ally',
        role: 'lion',
        speaker: '사자',
        portrait: './assets/images/lion_idle.png',
        text: '그 폭주를 멈추러 왔다. 까마귀여, 흩날리는 불꽃을 모두 삼켜 되돌려주자!',
      },
      {
        side: 'ally',
        role: 'crow',
        speaker: '까마귀',
        portrait: './assets/images/crow_partner.png',
        text: '좋소! 내 날개가 형님의 사자후를 끝까지 엄호하리다!',
      },
    ],
  },

  stage2_summer: {
    bossPortrait: './assets/images/boss_summer.png',
    bossName: '태양의 화염신',
    lines: [
      {
        side: 'boss',
        role: 'boss',
        speaker: '태양의 화염신',
        portrait: './assets/images/boss_summer.png',
        text: '봄의 수호령을 꺾고 여기까지 오다니 제법이군. 하지만 내 폭염 앞에서는 재조차 남지 않을 것이다!',
      },
      {
        side: 'ally',
        role: 'lion',
        speaker: '사자',
        portrait: './assets/images/lion_idle.png',
        text: '뜨거울수록 내 갈기의 불꽃도 더 크게 타오른다. 그 태양의 힘, 내가 그대로 삼켜주마!',
      },
      {
        side: 'ally',
        role: 'crow',
        speaker: '까마귀',
        portrait: './assets/images/crow_partner.png',
        text: '열선이 붉게 예고될 때를 노리시오, 형님! 틈이 보이면 바로 치고 들어가겠소!',
      },
    ],
  },

  stage3_autumn: {
    bossPortrait: './assets/images/boss_autumn.png',
    bossName: '낙엽과 검풍의 무사',
    lines: [
      {
        side: 'boss',
        role: 'boss',
        speaker: '낙엽과 검풍의 무사',
        portrait: './assets/images/boss_autumn.png',
        text: '바람에 흩날리는 낙엽처럼… 너희의 발걸음도 이 검풍 앞에 끊어질 뿐이다.',
      },
      {
        side: 'ally',
        role: 'crow',
        speaker: '까마귀',
        portrait: './assets/images/crow_partner.png',
        text: '칼날이 예리하구려… 하지만 형님과 내 호흡 앞에서는 그 검풍도 읽힐 뿐이오!',
      },
      {
        side: 'ally',
        role: 'lion',
        speaker: '사자',
        portrait: './assets/images/lion_idle.png',
        text: '가을의 정적까지 되찾겠다. 정면으로 승부하자, 무사여!',
      },
    ],
  },

  stage4_winter: {
    bossPortrait: './assets/images/boss_winter.png',
    bossName: '설원의 빙결왕',
    lines: [
      {
        side: 'boss',
        role: 'boss',
        speaker: '설원의 빙결왕',
        portrait: './assets/images/boss_winter.png',
        text: '사계절의 끝자락까지 다다랐구나. 모든 생명을 얼려 영원한 고요 속에 가두리라.',
      },
      {
        side: 'ally',
        role: 'lion',
        speaker: '사자',
        portrait: './assets/images/lion_idle.png',
        text: '멈춘 계절에는 내일이 없다! 봄·여름·가을을 지나 모은 힘으로 이 얼음을 깨뜨리겠다!',
      },
      {
        side: 'ally',
        role: 'crow',
        speaker: '까마귀',
        portrait: './assets/images/crow_partner.png',
        text: '마지막 결전이오, 형님! 지금껏 아껴둔 우리 합동기의 진가를 보여줍시다!',
      },
      {
        side: 'boss',
        role: 'boss',
        speaker: '설원의 빙결왕',
        portrait: './assets/images/boss_winter.png',
        text: '오라, 까마귀와 사자여! 한겨울의 폭풍을 견뎌 보아라!',
      },
    ],
  },
};

export const ENDING_EPILOGUE =
  '사계절의 균형이 되살아났다. 평온한 아침 햇살 아래, 사자와 까마귀는 다시 찾아온 사계절을 말없이 바라보았다.';
