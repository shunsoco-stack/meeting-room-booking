import { timesOverlap } from "./conflicts.ts";
import { fromMinutes, getJstNow, shiftDate, toMinutes } from "./dates.ts";
import type { BoardData, Booking, JstNow, Room } from "./types.ts";

export const OFFICE_NAME = "（架空）南口オフィス";

const ROOM_IDS = ["meeting-a", "meeting-b", "focus-booth", "call-booth"] as const;
type RoomId = (typeof ROOM_IDS)[number];

const ROOMS: (Room & { id: RoomId })[] = [
  {
    id: "meeting-a",
    name: "会議室 A",
    kind: "meeting",
    capacity: 8,
    equipment: ["大型モニタ", "ホワイトボード", "HDMIケーブル"],
    opensAt: "08:30",
    closesAt: "19:30",
  },
  {
    id: "meeting-b",
    name: "会議室 B",
    kind: "meeting",
    capacity: 4,
    equipment: ["モニタ", "WEB会議カメラ"],
    opensAt: "09:00",
    closesAt: "21:00",
  },
  {
    id: "focus-booth",
    name: "集中ブース",
    kind: "booth",
    capacity: 1,
    equipment: ["電源", "デスクライト"],
    opensAt: "00:00",
    closesAt: "23:59",
  },
  {
    id: "call-booth",
    name: "通話ブース",
    kind: "booth",
    capacity: 2,
    equipment: ["電源", "ヘッドセット"],
    opensAt: "07:30",
    closesAt: "23:59",
  },
];

type Plan = [
  start: string,
  end: string,
  title: string,
  booker: string,
  attendees: number,
  note?: string,
];
type Schedule = Partial<Record<RoomId, Plan[]>>;

const THREE_DAYS_AGO: Schedule = {
  "meeting-a": [
    ["08:45", "10:15", "売場変更の打ち合わせ", "売場担当", 5, "レイアウト案を持参"],
    ["10:30", "12:00", "月次実績の読み合わせ", "経理担当", 6],
    ["12:40", "14:45", "操作研修", "研修担当", 8, "モニタを使用"],
    ["15:00", "17:25", "棚卸し手順の確認", "在庫担当", 5],
    ["17:35", "19:15", "次週の作業見積もり", "運営担当", 4],
  ],
  "meeting-b": [
    ["09:10", "10:45", "納品スケジュールの確認", "仕入担当", 3],
    ["11:05", "12:40", "案内文のすり合わせ", "広報担当", 3],
    ["13:10", "15:20", "展示物の配置レビュー", "売場担当", 4],
    ["15:45", "17:15", "手順書の文章確認", "資料担当", 2],
    ["17:15", "18:45", "確認事項の整理", "事務担当", 2],
    ["19:05", "20:35", "注文内容の再確認", "受注担当", 3],
  ],
  "focus-booth": [
    ["08:15", "10:30", "帳票の照合", "経理担当", 1],
    ["10:50", "13:20", "マニュアル原稿の整理", "資料担当", 1],
    ["13:55", "16:30", "発注表の集計", "仕入担当", 1],
    ["16:40", "18:30", "報告資料の下書き", "運営担当", 1],
    ["19:05", "21:30", "写真データの整理", "広報担当", 1],
  ],
  "call-booth": [
    ["08:05", "09:35", "配送条件の確認", "配送担当", 1],
    ["09:55", "11:10", "仕入先との連絡", "仕入担当", 2],
    ["11:40", "13:15", "問い合わせ内容の確認", "窓口担当", 1],
    ["13:30", "15:20", "オンライン説明会", "研修担当", 2],
    ["16:00", "18:10", "納品先への折り返し", "配送担当", 1],
    ["18:30", "20:00", "画面共有のテスト", "運営担当", 2],
  ],
};

const TWO_DAYS_AGO: Schedule = {
  "meeting-a": [
    ["08:30", "09:50", "製品説明の練習", "研修担当", 7],
    ["10:10", "11:10", "手順変更の相談", "運営担当", 5],
    ["11:10", "12:55", "前週の振り返り", "売場担当", 6],
    ["13:15", "15:55", "繁忙期の準備会", "事務担当", 8, "ホワイトボードを使用"],
    ["16:20", "18:50", "改善案のレビュー", "資料担当", 4],
  ],
  "meeting-b": [
    ["09:00", "10:30", "掲載内容の確認", "広報担当", 3],
    ["10:30", "12:20", "配送経路の見直し", "配送担当", 4],
    ["12:50", "14:15", "受注フローの確認", "受注担当", 2],
    ["14:40", "16:55", "月末資料の作成", "経理担当", 3],
    ["17:10", "19:40", "問い合わせ事例の整理", "窓口担当", 3],
    ["19:50", "20:50", "新しい帳票の試用", "事務担当", 2],
  ],
  "focus-booth": [
    ["07:50", "09:20", "申込内容の確認", "受注担当", 1],
    ["09:35", "12:05", "利用案内の原稿作成", "資料担当", 1],
    ["12:30", "14:40", "見積書の作成", "事務担当", 1],
    ["15:10", "17:40", "データ入力と照合", "在庫担当", 1],
    ["18:10", "20:20", "掲載文の推敲", "広報担当", 1],
  ],
  "call-booth": [
    ["07:50", "09:45", "到着時間の連絡", "配送担当", 1],
    ["10:00", "11:35", "オンライン案内", "窓口担当", 1],
    ["11:50", "13:20", "確認連絡のまとめ", "事務担当", 2],
    ["14:00", "16:30", "リモート講習", "研修担当", 2, "ヘッドセットを使用"],
    ["16:45", "17:55", "取扱条件の確認", "仕入担当", 1],
    ["18:40", "21:00", "説明動画の収録", "広報担当", 2],
  ],
};

const YESTERDAY: Schedule = {
  "meeting-a": [
    ["08:40", "10:00", "展示の設営相談", "売場担当", 5],
    ["10:00", "11:50", "販売資料のレビュー", "広報担当", 7],
    ["12:05", "13:25", "備品点検の打ち合わせ", "運営担当", 4],
    ["14:00", "16:20", "納品手順の確認", "仕入担当", 6, "配布資料あり"],
    ["16:35", "18:30", "新しい案内手順の研修", "研修担当", 8],
    ["18:45", "19:25", "次回に向けた申し送り", "事務担当", 3],
  ],
  "meeting-b": [
    ["09:10", "11:15", "販促物の見本確認", "広報担当", 4],
    ["11:25", "12:50", "注文票の確認", "受注担当", 3],
    ["13:25", "15:10", "展示準備の分担", "売場担当", 4],
    ["15:20", "17:25", "集計手順の見直し", "経理担当", 3],
    ["17:50", "19:30", "配送手配の相談", "配送担当", 2],
    ["20:00", "20:45", "翌日の資料確認", "資料担当", 3],
  ],
  "focus-booth": [
    ["07:40", "10:20", "発注書の作成", "仕入担当", 1],
    ["10:35", "12:35", "帳票の校正", "経理担当", 1],
    ["13:25", "15:00", "店内案内の下書き", "資料担当", 1],
    ["15:10", "18:10", "在庫データの入力", "在庫担当", 1],
    ["18:35", "21:20", "研修資料の仕上げ", "研修担当", 1],
  ],
  "call-booth": [
    ["08:10", "09:30", "前日の問い合わせ対応", "窓口担当", 1],
    ["09:50", "11:20", "倉庫との確認", "在庫担当", 2],
    ["11:35", "13:35", "商品説明の配信", "広報担当", 1],
    ["14:00", "15:35", "集荷の時間調整", "配送担当", 1],
    ["15:45", "17:50", "利用説明の読み合わせ", "資料担当", 2],
    ["18:00", "20:45", "研修の画面共有", "研修担当", 2],
  ],
};

const TODAY: Schedule = {
  "meeting-a": [
    ["08:50", "09:40", "朝の連絡会", "運営担当", 5],
    ["10:10", "11:20", "納品段取りの確認", "仕入担当", 6, "大型モニタを使用"],
    ["11:20", "12:00", "売場変更レビュー", "売場担当", 4],
    ["13:20", "14:45", "操作のミニ研修", "研修担当", 7],
    ["16:00", "17:40", "手順書の改訂案", "資料担当", 4, "ホワイトボードを使用"],
  ],
  "meeting-b": [
    ["09:30", "10:20", "印刷物の確認", "広報担当", 3],
    ["10:45", "12:10", "受注の振り返り", "受注担当", 4],
    ["13:00", "14:10", "納品日程の相談", "配送担当", 3],
    ["15:30", "16:25", "集計表の使い方", "経理担当", 2],
    ["18:20", "19:05", "明日の資料確認", "事務担当", 3],
  ],
  "focus-booth": [
    ["08:30", "09:25", "帳票の確認", "経理担当", 1],
    ["10:00", "11:35", "在庫表の差分入力", "在庫担当", 1],
    ["12:45", "13:35", "原稿の整理", "資料担当", 1],
    ["14:00", "15:30", "研修の台本準備", "研修担当", 1],
    ["17:50", "19:30", "作業記録の入力", "運営担当", 1],
  ],
  "call-booth": [
    ["08:15", "09:00", "当日の配送確認", "配送担当", 1],
    ["10:30", "11:30", "オンライン機器説明", "研修担当", 2],
    ["13:15", "14:00", "問い合わせへの折り返し", "窓口担当", 1],
    ["15:20", "16:40", "掲示物の説明収録", "広報担当", 2],
    ["18:00", "19:25", "翌週の到着確認", "仕入担当", 1],
  ],
};

const TOMORROW: Schedule = {
  "meeting-a": [
    ["09:30", "10:30", "資料の共同チェック", "資料担当", 4],
    ["14:30", "16:00", "店内案内の打ち合わせ", "売場担当", 5],
  ],
  "meeting-b": [["11:00", "12:20", "配送まとめの確認", "配送担当", 3]],
  "focus-booth": [
    ["08:20", "09:10", "見積もりの整理", "事務担当", 1],
    ["13:15", "14:05", "棚卸し表の入力", "在庫担当", 1],
  ],
  "call-booth": [["16:10", "16:55", "納品条件の最終確認", "仕入担当", 2]],
};

function makeBooking(
  date: string,
  roomId: RoomId,
  key: string,
  plan: Plan,
  status: Booking["status"] = "active",
): Booking {
  const [start, end, title, booker, attendees, note = ""] = plan;
  return {
    id: `demo-${date}-${roomId}-${key}`,
    date,
    roomId,
    start,
    end,
    title,
    booker,
    attendees,
    note,
    status,
  };
}

function makeDay(date: string, schedule: Schedule): Booking[] {
  return ROOM_IDS.flatMap((id) =>
    (schedule[id] ?? []).map((plan, index) => makeBooking(date, id, String(index + 1), plan)),
  );
}

function makeToday(now: JstNow): Booking[] {
  const today = makeDay(now.date, TODAY);
  const minute = toMinutes(now.time);
  const lastMinute = toMinutes("23:59");
  if (minute === lastMinute) return today;

  const start = Math.max(0, Math.floor(minute / 10) * 10 - 10);
  const nextBlock = Math.floor(minute / 5) * 5 + 15;
  const end = minute === lastMinute - 1 ? lastMinute : Math.min(lastMinute - 1, nextBlock);
  const title = minute < 8 * 60 ? "朝の資料準備" : "引継ぎメモの整理";
  const current = makeBooking(now.date, "focus-booth", "current", [
    fromMinutes(start),
    fromMinutes(end),
    title,
    "事務担当",
    1,
  ]);
  const liveBookings = [current];
  if (end < lastMinute) {
    liveBookings.push(
      makeBooking(now.date, "focus-booth", "next", [
        current.end,
        fromMinutes(Math.min(lastMinute, end + 25)),
        "操作メモの下書き",
        "資料担当",
        1,
      ]),
    );
  }

  return [
    ...today.filter(
      (booking) =>
        booking.roomId !== "focus-booth" ||
        !liveBookings.some((liveBooking) => timesOverlap(booking, liveBooking)),
    ),
    ...liveBookings,
  ];
}

function makeRelativeDay(date: string, offset: number, schedule: Schedule): Booking[] {
  const relativeDate = shiftDate(date, offset);
  return relativeDate ? makeDay(relativeDate, schedule) : [];
}

export function createSeed(now: Date): BoardData {
  const jstNow = getJstNow(now);
  const threeDaysAgo = shiftDate(jstNow.date, -3);
  const olderBookings: Booking[] = [];
  if (threeDaysAgo) {
    olderBookings.push(
      ...makeDay(threeDaysAgo, THREE_DAYS_AGO),
      makeBooking(
        threeDaysAgo,
        "call-booth",
        "cancelled",
        ["10:00", "10:45", "配送予定の照会", "配送担当", 1, "予定変更により取消"],
        "cancelled",
      ),
    );
  }

  return {
    version: 1,
    updatedAt: now.toISOString(),
    rooms: ROOMS.map((room) => ({ ...room, equipment: [...room.equipment] })),
    bookings: [
      ...olderBookings,
      ...makeRelativeDay(jstNow.date, -2, TWO_DAYS_AGO),
      ...makeRelativeDay(jstNow.date, -1, YESTERDAY),
      ...makeToday(jstNow),
      ...makeRelativeDay(jstNow.date, 1, TOMORROW),
    ],
  };
}
