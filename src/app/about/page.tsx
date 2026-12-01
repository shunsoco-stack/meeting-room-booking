import type { Metadata } from "next";
import { AppLink } from "@/components/app-link";
import { Icon } from "@/components/icon";
import "@/components/management.css";

export const metadata: Metadata = { title: "このデモについて" };

export default function AboutPage() {
  return (
    <>
      <header className="page-heading">
        <h1>このデモについて</h1>
        <p>小さな事業所や店舗のための、会議室とブースの予約ボードです。</p>
      </header>

      <section className="panel mrb-about-hero">
        <div className="mrb-icon-tile">
          <Icon name="rooms" />
        </div>
        <div className="mrb-card-heading">
          <h2>（架空）南口オフィス</h2>
          <p>
            デモ用の架空データです。部屋名や予約者名を含む予約例を使って、空きの確認から予約・取消まで試せます。
          </p>
        </div>
        <AppLink href="/" className="button button-primary">
          今日のボードを見る <Icon name="arrow-right" />
        </AppLink>
      </section>

      <div className="mrb-about-grid">
        <section className="panel mrb-about-card">
          <div className="mrb-icon-tile">
            <Icon name="shield" />
          </div>
          <div className="mrb-card-heading">
            <h2>データの保存先</h2>
            <p>
              設定と予約は、このブラウザのローカルストレージに保存されます。別のブラウザに移す場合はJSONバックアップを使えます。
            </p>
          </div>
          <AppLink href="/backup" className="button button-secondary">
            バックアップへ <Icon name="arrow-right" />
          </AppLink>
        </section>

        <section className="panel mrb-about-card">
          <div className="mrb-icon-tile">
            <Icon name="clock" />
          </div>
          <div className="mrb-card-heading">
            <h2>日本時間で表示</h2>
            <p>
              日付・時刻は日本時間で扱います。最初の予約例は、初回に開いた時点の日本時間に合わせて作ります。
            </p>
          </div>
        </section>
      </div>

      <dl className="mrb-credit">
        <dt>作者</dt>
        <dd>きんじょー</dd>
      </dl>
    </>
  );
}
