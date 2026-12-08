import { Capacitor } from '@capacitor/core';
import type { Product } from '@capgo/native-purchases';
import { Check, Lock, RotateCcw, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  fetchUnlockProduct,
  purchaseFullUnlock,
  restoreFullUnlock,
  saveCachedUnlock,
} from '../game/purchases';

interface UnlockModalProps {
  onClose: () => void;
  onUnlocked: () => void;
}

interface MathChallenge {
  a: number;
  b: number;
  answer: number;
}

function createMathChallenge(): MathChallenge {
  const a = 11 + Math.floor(Math.random() * 9); // 11..19
  const b = 4 + Math.floor(Math.random() * 6); // 4..9
  return { a, b, answer: a * b };
}

export function UnlockModal({ onClose, onUnlocked }: UnlockModalProps) {
  const [gatePassed, setGatePassed] = useState(false);
  const [challenge, setChallenge] = useState<MathChallenge>(() => createMathChallenge());
  const [inputVal, setInputVal] = useState('');
  const [gateError, setGateError] = useState('');

  const [product, setProduct] = useState<Product | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!gatePassed) return;
    let active = true;
    setLoadingProduct(true);
    void fetchUnlockProduct().then((p) => {
      if (!active) return;
      setProduct(p);
      setLoadingProduct(false);
    });
    return () => {
      active = false;
    };
  }, [gatePassed]);

  const handleGateSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(inputVal.trim());
    if (!Number.isFinite(parsed) || parsed !== challenge.answer) {
      setGateError('Not quite right — ask a parent to try the new question.');
      setChallenge(createMathChallenge());
      setInputVal('');
      return;
    }
    setGateError('');
    setGatePassed(true);
  };

  const handleBuy = async () => {
    setBusy(true);
    setStatusMsg('');
    const result = await purchaseFullUnlock(product?.offerToken);
    setBusy(false);

    if (result.status === 'unlocked') {
      onUnlocked();
      return;
    }
    if (result.status === 'pending') {
      setStatusMsg(
        'Purchase is waiting for parent/family approval in Google Play. It will unlock automatically once approved.'
      );
      return;
    }
    if (result.status === 'canceled') {
      setStatusMsg('');
      return;
    }
    setStatusMsg(result.message);
  };

  const handleRestore = async () => {
    setBusy(true);
    setStatusMsg('');
    const res = await restoreFullUnlock();
    setBusy(false);
    if (res.unlocked) {
      onUnlocked();
      return;
    }
    setStatusMsg(res.message);
  };

  const handleDevUnlock = () => {
    saveCachedUnlock(true);
    onUnlocked();
  };

  const isNative = Capacitor.isNativePlatform();

  return (
    <div
      className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={gatePassed ? 'Unlock Full Colony' : 'Parents Only Check'}
    >
      <div className="w-full max-w-md rounded-3xl bg-[#152d1b] border-2 border-emerald-700/80 p-6 shadow-2xl relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {!gatePassed ? (
          <form onSubmit={handleGateSubmit} className="pt-1">
            <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300 mb-4">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl font-extrabold text-white mb-1">
              Parents Only
            </h2>
            <p className="text-sm text-emerald-100/80 leading-relaxed mb-4">
              Ask a parent or guardian to answer this question before viewing store purchases.
            </p>

            <div className="rounded-2xl bg-[#102315] border border-emerald-800/80 p-4 mb-4 text-center">
              <div className="text-xs text-emerald-200/70 mb-1">Solve to continue</div>
              <div className="font-display text-2xl font-extrabold text-amber-300 font-mono-tabular">
                {challenge.a} × {challenge.b} = ?
              </div>
            </div>

            <input
              type="number"
              inputMode="numeric"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="Enter answer"
              autoFocus
              className="w-full min-h-[48px] rounded-xl bg-[#0e1f13] border border-emerald-700/80 focus:border-amber-400 outline-none px-4 text-center font-mono-tabular text-lg text-white mb-3"
            />

            {gateError && (
              <p className="text-xs text-rose-300 text-center mb-3">{gateError}</p>
            )}

            <button
              type="submit"
              className="min-h-[48px] w-full rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm cursor-pointer border-b-4 border-amber-600"
            >
              Continue
            </button>
          </form>
        ) : (
          <div className="pt-1">
            <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300 mb-4">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl font-extrabold text-white mb-1">
              Unlock Full Colony
            </h2>
            <p className="text-sm text-emerald-100/80 mb-4">
              Levels 1–3 are free forever. Unlock the full garden with a single one-time purchase:
            </p>

            <ul className="space-y-2.5 mb-5 text-sm text-emerald-50">
              <li className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-md bg-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </span>
                <span>All 9 handcrafted mosaics (Levels 4–9)</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-md bg-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </span>
                <span>Unlimited Endless puzzle generator</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-md bg-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </span>
                <span>100% Ad-Free, offline, and kid-safe forever</span>
              </li>
            </ul>

            {statusMsg && (
              <p className="text-xs text-amber-200 bg-[#102315] border border-emerald-800/70 rounded-xl p-3 mb-4 leading-relaxed">
                {statusMsg}
              </p>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={busy || loadingProduct}
                onClick={handleBuy}
                className="min-h-[50px] w-full rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer border-b-4 border-amber-600"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {busy
                    ? 'Connecting to store...'
                    : product?.priceString
                      ? `Unlock Full Game · ${product.priceString}`
                      : 'Unlock Full Game'}
                </span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleRestore}
                className="min-h-[46px] w-full rounded-2xl bg-[#1f4428] hover:bg-[#275633] disabled:opacity-60 border border-emerald-700/70 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restore Purchase</span>
              </button>

              {!isNative && import.meta.env.DEV && (
                <button
                  type="button"
                  onClick={handleDevUnlock}
                  className="min-h-[40px] w-full rounded-xl bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-700/50 text-emerald-200 text-xs font-medium cursor-pointer"
                >
                  Dev Preview Unlock (Stripped in Store Builds)
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
