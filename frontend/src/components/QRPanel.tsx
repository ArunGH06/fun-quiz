import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

// Build a join URL a phone on the same Wi-Fi can actually open. Opening the
// host page at "localhost" would otherwise bake "localhost" into the QR, which
// points the phone at itself ("site can't be reached"). We ask the backend for
// its LAN IP and keep the current protocol/port.
function isLocal(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
}

function useJoinUrl(pin: string): { url: string; reachable: boolean } {
  const [host, setHost] = useState<string>(window.location.hostname);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/server-info")
      .then((r) => r.json())
      .then((d: { lan_ip?: string }) => {
        if (alive && d.lan_ip && isLocal(window.location.hostname)) setHost(d.lan_ip);
      })
      .catch(() => { /* fall back to current hostname */ })
      .finally(() => { if (alive) setChecked(true); });
    return () => { alive = false; };
  }, []);

  const port = window.location.port ? `:${window.location.port}` : "";
  return {
    url: `${window.location.protocol}//${host}${port}/?pin=${pin}`,
    reachable: !checked || !isLocal(host),
  };
}

export default function QRPanel({ pin }: { pin: string }) {
  const { url, reachable } = useJoinUrl(pin);
  return (
    <div className="card flex flex-col items-center gap-3 p-6 text-brand-text-primary">
      <div className="label-eyebrow">Scan to join ✦</div>
      <div className="text-center text-lg font-semibold break-all text-brand-text-primary">{url.replace(/^https?:\/\//, "")}</div>
      <div className="rounded-2xl border border-brand-stroke-secondary bg-brand-card-bg p-3">
        <QRCodeSVG value={url} size={220} />
      </div>
      {!reachable && (
        <p role="alert" className="max-w-sm text-center font-semibold text-brand-error">
          Phones can't open this address. Reopen this page using your computer's Wi-Fi address instead of "localhost".
        </p>
      )}
      <div className="text-center">
        <div className="label-eyebrow">Game PIN</div>
        <div className="font-serif text-6xl font-semibold tracking-widest lining-nums tabular-nums text-brand-stroke">{pin}</div>
      </div>
    </div>
  );
}
