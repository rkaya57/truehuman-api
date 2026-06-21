import { randomInt } from 'node:crypto';

export const handTasks = [
  {
    id: 'ok_sign',
    type: 'hand',
    title: 'OK isareti yap',
    instruction: 'Basparmagin ve isaret parmagini birlestirip halka yap, diger uc parmagini acik tut.',
    duration_seconds: 8
  },
  {
    id: 'two_fingers',
    type: 'hand',
    title: '2 parmak (V) goster',
    instruction: 'Isaret ve orta parmagini acik tut (V/zafer isareti), diger parmaklarin kapali kalsin.',
    duration_seconds: 8
  },
  {
    id: 'show_three_fingers',
    type: 'hand',
    title: '3 parmak goster',
    instruction: 'Elini kadraja al ve uc parmagini acik tut.',
    duration_seconds: 8
  },
  {
    id: 'show_palm',
    type: 'hand',
    title: 'Avucunu kameraya goster',
    instruction: 'Avucunu kameraya dogru cevir, bes parmagini rahatca ac.',
    duration_seconds: 8
  },
  {
    id: 'make_fist',
    type: 'hand',
    title: 'Yumruk yap',
    instruction: 'Elini kamerada tutarak yumruk yap, parmaklarin kapali olsun.',
    duration_seconds: 8
  },
  {
    id: 'thumbs_up',
    type: 'hand',
    title: 'Basparmagini kaldir',
    instruction: 'Basparmagini yukari kaldir, diger parmaklarini kapali tut.',
    duration_seconds: 8
  }
];

export const faceTasks = [
  {
    id: 'blink_twice',
    type: 'face',
    title: '2 kez goz kirp',
    instruction: 'Yuzun kadrajdayken yavasca iki net goz kirpma yap.',
    duration_seconds: 9
  },
  {
    id: 'look_right_center',
    type: 'face',
    title: 'Saga bak sonra kameraya bak',
    instruction: 'Once yavasca saga bak, ardindan tekrar kameraya don.',
    duration_seconds: 9
  },
  {
    id: 'look_left_center',
    type: 'face',
    title: 'Sola bak sonra kameraya bak',
    instruction: 'Once yavasca sola bak, ardindan tekrar kameraya don.',
    duration_seconds: 9
  },
  {
    id: 'follow_dot',
    type: 'face',
    title: 'Mavi noktayi gozlerinle takip et',
    instruction: 'Ekranda yavasca hareket eden mavi noktayi sadece gozlerinle takip et.',
    duration_seconds: 14
  },
  {
    id: 'look_both',
    type: 'face',
    title: 'Saga ve sola bak',
    instruction: 'Once yavasca saga bak, sonra sola bak, ardindan tekrar kameraya don.',
    duration_seconds: 10
  }
];

// Yüz doğrulaması iki aşamalı: önce ekrandaki noktayı takip (follow_dot),
// sonra başı/gözü sağa-sola çevirme (look_both). El görevi rastgele seçilir.
export function createRandomTaskSet() {
  const handTask = handTasks[randomInt(handTasks.length)];
  const followDot = faceTasks.find((t) => t.id === 'follow_dot');
  const lookBoth = faceTasks.find((t) => t.id === 'look_both');
  return [
    decorateTask(handTask, 1),
    decorateTask(followDot, 2),
    decorateTask(lookBoth, 3)
  ];
}

function decorateTask(task, order) {
  return {
    ...task,
    order
  };
}
