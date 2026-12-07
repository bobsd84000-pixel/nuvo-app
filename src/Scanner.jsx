import React, { useEffect, useRef, useState } from 'react';

export default function Scanner({ onCode, onClose }) {
  const videoRef = useRef(null);
  const onCodeRef = useRef(onCode);
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');

  useEffect(() => {
    onCodeRef.current = onCode;
  }, [onCode]);

  useEffect(() => {
    let controls = null;
    let done = false;

    (async () => {
      try {
        const [browser, lib] = await Promise.all([
          import('@zxing/browser'),
          import('@zxing/library'),
        ]);
        const hints = new Map();
        hints.set(lib.DecodeHintType.POSSIBLE_FORMATS, [
          lib.BarcodeFormat.EAN_13,
          lib.BarcodeFormat.EAN_8,
          lib.BarcodeFormat.UPC_A,
          lib.BarcodeFormat.UPC_E,
        ]);
        const reader = new browser.BrowserMultiFormatReader(hints);
        const c = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } }, audio: false },
          videoRef.current,
          (result) => {
            if (result && !done) {
              done = true;
              onCodeRef.current(result.getText());
            }
          }
        );
        if (done) c.stop();
        else controls = c;
      } catch (e) {
        if (!done) setError('Caméra indisponible. Saisis le code à la main.');
      }
    })();

    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);

    return () => {
      done = true;
      window.removeEventListener('keydown', onKey);
      if (controls) controls.stop();
    };
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const code = manual.replace(/\D/g, '');
    if (code.length >= 8 && code.length <= 14) onCode(code);
    else setError('Code invalide : 8 à 14 chiffres.');
  };

  return (
    <div className="nv-scan" role="dialog" aria-modal="true" aria-label="Scanner un code-barres">
      <div className="nv-wrap">
        <div className="nv-scan-top">
          <span className="nv-scan-title">Scanner un code-barres</span>
          <button className="nv-btn nv-btn--ghost" onClick={onClose} aria-label="Fermer le scanner">×</button>
        </div>

        <video ref={videoRef} className="nv-video" playsInline muted autoPlay />
        <p className="nv-sub">Cadre le code-barres du produit dans l'image.</p>

        <form className="nv-search" onSubmit={submit}>
          <input
            className="nv-input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder="Ou saisir le code…"
            aria-label="Saisir le code-barres"
            value={manual}
            onChange={(e) => { setManual(e.target.value); setError(''); }}
          />
          <button className="nv-btn" type="submit">Chercher</button>
        </form>

        {error && <p className="nv-status" role="alert">{error}</p>}
      </div>
    </div>
  );
}
