"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import exifr from "exifr";
import { v4 as uuidv4 } from "uuid";
import { resolveLocation, SEED_EVENT } from "@/lib/location";
import { generateTitle, generateDescription, formatDate } from "@/lib/memoryText";
import { decorateImage } from "@/lib/decorate";
import MemoryCard from "@/components/MemoryCard";

const STEPS = {
  NFC: "nfc",
  GREETING: "greeting",
  PICKER: "picker",
  WEBCAM: "webcam",
  PROCESSING: "processing",
  CONFIRM: "confirm",
  NOTE: "note",
  CARD: "card",
};

const NFC_EVENT_CODE = "DEVFESTDC";

// Best-effort browser geolocation — used when the photo has no EXIF GPS
// (e.g. a webcam snapshot). Never blocks the flow for long.
function getBrowserLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      { timeout: 3000, maximumAge: 60000 }
    );
  });
}

export default function CaptureFlow({ onComplete, onClose }) {
  const [step, setStep] = useState(STEPS.NFC);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [meta, setMeta] = useState(null); // { eventName, location, capturedAt, lat, lon }
  const [note, setNote] = useState("");
  const [memory, setMemory] = useState(null);
  const [saveState, setSaveState] = useState("idle"); // idle | saving | saved
  const [syncBadge, setSyncBadge] = useState("pending"); // pending | ok | failed
  const [mintBadge, setMintBadge] = useState("pending");
  const [webcamError, setWebcamError] = useState(null);
  const [nfcSupported, setNfcSupported] = useState(false);
  const [nfcStatus, setNfcStatus] = useState("idle"); // idle | scanning | mismatch | error
  const [nfcWriteStatus, setNfcWriteStatus] = useState("idle"); // idle | writing | done | error
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const nfcAbortRef = useRef(null);
  const imageUrlRef = useRef(null);

  useEffect(() => {
    setNfcSupported(typeof window !== "undefined" && "NDEFReader" in window);
  }, []);

  function openPicker() {
    inputRef.current?.click();
  }

  function goToGreeting() {
    nfcAbortRef.current?.abort();
    setStep(STEPS.GREETING);
    setTimeout(() => setStep(STEPS.PICKER), 1600);
  }

  function skipNfc() {
    nfcAbortRef.current?.abort();
    setStep(STEPS.PICKER);
  }

  async function scanNfc() {
    if (!nfcSupported) {
      setNfcStatus("error");
      return;
    }
    setNfcStatus("scanning");
    try {
      const ndef = new window.NDEFReader();
      const controller = new AbortController();
      nfcAbortRef.current = controller;
      await ndef.scan({ signal: controller.signal });
      ndef.onreading = (event) => {
        const record = event.message.records[0];
        let text = "";
        try {
          text = new TextDecoder(record.encoding || "utf-8").decode(record.data).trim().toUpperCase();
        } catch {
          text = "";
        }
        if (text.includes(NFC_EVENT_CODE)) {
          goToGreeting();
        } else {
          setNfcStatus("mismatch");
        }
      };
      ndef.onreadingerror = () => setNfcStatus("error");
    } catch {
      setNfcStatus("error");
    }
  }

  async function writeTestTag() {
    if (!nfcSupported) return;
    setNfcWriteStatus("writing");
    try {
      const ndef = new window.NDEFReader();
      await ndef.write({ records: [{ recordType: "text", data: NFC_EVENT_CODE }] });
      setNfcWriteStatus("done");
    } catch {
      setNfcWriteStatus("error");
    }
  }

  async function startWebcam() {
    setWebcamError(null);
    setStep(STEPS.WEBCAM);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      setWebcamError("Couldn't access the webcam — check permissions, or upload a photo instead.");
    }
  }

  function stopWebcam() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  function cancelWebcam() {
    stopWebcam();
    setStep(STEPS.PICKER);
  }

  async function capturePhoto() {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    stopWebcam();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    const f = new File([blob], `memento-webcam-${Date.now()}.jpg`, { type: "image/jpeg" });
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setStep(STEPS.PROCESSING);
    await processFile(f);
  }

  useEffect(() => () => {
    stopWebcam();
    nfcAbortRef.current?.abort();
  }, []);

  async function handleFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setStep(STEPS.PROCESSING);
    await processFile(f);
  }

  async function processFile(f) {
    let lat = null;
    let lon = null;
    let capturedAt = new Date().toISOString();

    try {
      const data = await exifr.parse(f, { gps: true, pick: ["DateTimeOriginal", "CreateDate", "latitude", "longitude"] });
      if (data?.latitude != null && data?.longitude != null) {
        lat = data.latitude;
        lon = data.longitude;
      }
      const d = data?.DateTimeOriginal || data?.CreateDate;
      if (d) capturedAt = new Date(d).toISOString();
    } catch {
      // no EXIF available — fine, we fall back below
    }

    // No EXIF GPS (common for webcam snapshots) — try the browser's own
    // geolocation before falling back to the seeded DevFest DC event.
    if (lat == null || lon == null) {
      const browserPos = await getBrowserLocation();
      if (browserPos) {
        lat = browserPos.lat;
        lon = browserPos.lon;
      }
    }

    const resolved = await resolveLocation({ lat, lon });

    // Small deliberate pause so "Capturing your moment…" reads as real work.
    await new Promise((r) => setTimeout(r, 900));

    setMeta({
      eventName: resolved.eventName,
      location: resolved.location,
      capturedAt,
      lat,
      lon,
      source: resolved.source,
    });
    setStep(STEPS.CONFIRM);
  }

  function confirmLocation() {
    setStep(STEPS.NOTE);
  }

  async function generateMemento(noteOverride) {
    const finalNote = noteOverride !== undefined ? noteOverride : note;
    const capturedDate = new Date(meta.capturedAt);
    const title = generateTitle(capturedDate);
    const description = generateDescription(meta.eventName);
    const dateLabel = formatDate(capturedDate);

    const decorated = await decorateImage(file, {
      title,
      eventName: meta.eventName,
      location: meta.location,
      dateLabel,
    });

    const newMemory = {
      id: uuidv4(),
      title,
      description,
      note: finalNote,
      eventName: meta.eventName,
      location: meta.location,
      capturedAt: meta.capturedAt,
      lat: meta.lat,
      lon: meta.lon,
      image: decorated,
      savedLocally: false,
      synced: false,
      hedera: null,
    };
    setMemory(newMemory);
    setStep(STEPS.CARD);
  }

  async function handleSave() {
    if (!memory) return;
    setSaveState("saving");
    const saved = { ...memory, savedLocally: true };
    setMemory(saved);
    onComplete(saved); // instant local save — UI never blocks on the network
    setSaveState("saved");

    // Fire-and-forget: persist to Supabase, then mint on Hedera.
    // Both are best-effort; failure just leaves local-only badges (retryable).
    syncAndMint(saved);
  }

  // 25s, not 9s — a full-size phone photo (base64-encoded) over a slow/mobile
  // connection can genuinely take longer than a few seconds to upload.
  const SYNC_TIMEOUT_MS = 25000;

  async function trySync(m) {
    setSyncBadge("pending");
    try {
      const res = await fetch("/api/memories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(m),
        signal: AbortSignal.timeout(SYNC_TIMEOUT_MS),
      });
      const data = await res.json();
      if (data.ok) {
        imageUrlRef.current = data.imageUrl;
        setSyncBadge("ok");
        setMemory((prev) => (prev ? { ...prev, synced: true } : prev));
        onComplete({ ...m, synced: true });
        return data.imageUrl;
      }
      console.error("Supabase sync responded with an error:", data.error);
      setSyncBadge("failed");
    } catch (err) {
      console.error("Supabase sync failed:", err);
      setSyncBadge("failed");
    }
    return null;
  }

  async function tryMint(m, pointer) {
    setMintBadge("pending");
    try {
      const res = await fetch("/api/mint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: m.id, pointer: pointer || `memento:${m.id}` }),
        signal: AbortSignal.timeout(SYNC_TIMEOUT_MS),
      });
      const data = await res.json();
      if (data.ok) {
        const hedera = { tokenId: data.tokenId, serial: data.serial, txId: data.txId };
        setMintBadge("ok");
        setMemory((prev) => (prev ? { ...prev, hedera } : prev));
        onComplete({ ...m, hedera });
        return;
      }
      console.error("Hedera mint responded with an error:", data.error);
      setMintBadge("failed");
    } catch (err) {
      console.error("Hedera mint failed:", err);
      setMintBadge("failed");
    }
  }

  async function syncAndMint(m) {
    const imageUrl = await trySync(m);
    await tryMint(m, imageUrl);
  }

  function retrySync() {
    if (!memory) return;
    trySync(memory).then((imageUrl) => {
      if (imageUrl && mintBadge !== "ok") tryMint(memory, imageUrl);
    });
  }

  function retryMint() {
    if (!memory) return;
    tryMint(memory, imageUrlRef.current);
  }

  function handleShare() {
    const shareData = {
      title: memory.title,
      text: `${memory.title} — ${memory.description}`,
    };
    if (navigator.share) {
      navigator.share(shareData).catch(() => {});
    } else {
      navigator.clipboard?.writeText(`${shareData.title}\n${shareData.text}`);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/95 backdrop-blur-sm p-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFile}
      />
      <button
        onClick={onClose}
        className="absolute top-5 right-5 text-fg/50 hover:text-fg transition-colors text-sm font-mono cursor-pointer"
      >
        close ✕
      </button>

      <div className="w-full max-w-md">
        <AnimatePresence mode="wait">
          {step === STEPS.NFC && (
            <motion.div
              key="nfc"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              <p className="font-mono text-primary text-sm mb-4">step 0 — check in</p>
              <motion.div
                animate={nfcStatus === "scanning" ? { scale: [1, 1.08, 1] } : {}}
                transition={{ repeat: Infinity, duration: 1.4 }}
                className="w-20 h-20 mx-auto mb-6 rounded-full border-2 border-primary/50 flex items-center justify-center text-3xl"
              >
                📶
              </motion.div>
              <h2 className="font-display text-2xl font-bold mb-2">Tap your DevFest badge</h2>
              <p className="text-fg/60 text-sm mb-8">
                Hold your phone near the NFC tag to check in.
              </p>

              {nfcSupported ? (
                <button
                  onClick={scanNfc}
                  disabled={nfcStatus === "scanning"}
                  className="px-6 py-3 rounded-full bg-primary text-on-primary font-semibold hover:opacity-90 transition disabled:opacity-60 cursor-pointer"
                >
                  {nfcStatus === "scanning" ? "Scanning… hold your phone near the tag" : "Scan NFC Tag"}
                </button>
              ) : (
                <p className="mx-auto max-w-xs text-xs font-mono text-amber leading-relaxed">
                  NFC reading isn't available in this browser/connection. It needs
                  Chrome on Android over HTTPS (plain http:// on a LAN IP won't
                  expose it) — try the deployed Vercel URL on your phone.
                </p>
              )}
              {nfcStatus === "mismatch" && (
                <p className="mt-4 text-sm text-amber font-mono">
                  Tag didn't match {NFC_EVENT_CODE} — continuing anyway.
                </p>
              )}
              {nfcStatus === "error" && nfcSupported && (
                <p className="mt-4 text-sm text-red font-mono">
                  Couldn't read the tag — try again or skip.
                </p>
              )}

              <button
                onClick={skipNfc}
                className="block mx-auto mt-6 text-sm font-mono text-fg/40 hover:text-fg transition cursor-pointer"
              >
                skip — enter manually
              </button>

              {nfcSupported && (
                <button
                  onClick={writeTestTag}
                  className="block mx-auto mt-3 text-[11px] font-mono text-fg/30 hover:text-fg/60 transition cursor-pointer"
                >
                  {nfcWriteStatus === "writing"
                    ? "hold a blank tag near your phone…"
                    : nfcWriteStatus === "done"
                    ? `tag written ✓ (${NFC_EVENT_CODE})`
                    : nfcWriteStatus === "error"
                    ? "write failed — try again"
                    : "write a test tag"}
                </button>
              )}
            </motion.div>
          )}

          {step === STEPS.GREETING && (
            <motion.div
              key="greeting"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              <p className="text-5xl mb-6">👋</p>
              <h2 className="font-display text-3xl font-bold mb-3 text-glow">
                Welcome to DevFest DC 2026!
              </h2>
              <p className="text-fg/60">Let's capture this moment.</p>
            </motion.div>
          )}

          {step === STEPS.PICKER && (
            <motion.div
              key="picker"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              <p className="font-mono text-primary text-sm mb-4">step 1</p>
              <h2 className="font-display text-3xl font-bold mb-8">Capture your moment</h2>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={startWebcam}
                  className="px-6 py-3 rounded-full bg-primary text-on-primary font-semibold hover:opacity-90 transition cursor-pointer"
                >
                  Use Webcam
                </button>
                <button
                  onClick={openPicker}
                  className="px-6 py-3 rounded-full border border-border text-fg font-semibold hover:border-primary transition cursor-pointer"
                >
                  Upload Photo
                </button>
              </div>
              {webcamError && (
                <p className="mt-5 text-sm text-red font-mono">{webcamError}</p>
              )}
            </motion.div>
          )}

          {step === STEPS.WEBCAM && (
            <motion.div
              key="webcam"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              <p className="font-mono text-primary text-sm mb-4">step 1 — webcam</p>
              <div className="rounded-2xl overflow-hidden border border-border bg-surface aspect-square w-full max-w-sm mx-auto mb-6">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover -scale-x-100"
                />
              </div>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={capturePhoto}
                  className="px-6 py-3 rounded-full bg-primary text-on-primary font-semibold hover:opacity-90 transition cursor-pointer"
                >
                  Capture Photo
                </button>
                <button
                  onClick={cancelWebcam}
                  className="px-6 py-3 rounded-full border border-border text-fg font-semibold hover:border-primary transition cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          )}

          {step === STEPS.PROCESSING && (
            <motion.div
              key="processing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              {preview && (
                <img src={preview} alt="" className="w-40 h-40 object-cover rounded-2xl mx-auto mb-8 border border-border" />
              )}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1.1, ease: "linear" }}
                className="w-8 h-8 mx-auto mb-5 rounded-full border-2 border-primary border-t-transparent"
              />
              <p className="font-display text-xl">Capturing your moment…</p>
            </motion.div>
          )}

          {step === STEPS.CONFIRM && meta && (
            <motion.div
              key="confirm"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="bg-surface border border-border rounded-2xl p-6"
            >
              <p className="font-mono text-primary text-xs mb-4 uppercase tracking-wide">
                {meta.source === "gps" ? "Detected from photo" : "Confirm location"}
              </p>
              <label className="block text-xs font-mono text-fg/60 mb-1">Event</label>
              <input
                value={meta.eventName}
                onChange={(e) => setMeta({ ...meta, eventName: e.target.value })}
                className="w-full mb-4 bg-surface-2 border border-border rounded-lg px-3 py-2 font-display focus:outline-none focus:border-primary"
              />
              <label className="block text-xs font-mono text-fg/60 mb-1">Location</label>
              <input
                value={meta.location}
                onChange={(e) => setMeta({ ...meta, location: e.target.value })}
                className="w-full mb-6 bg-surface-2 border border-border rounded-lg px-3 py-2 font-display focus:outline-none focus:border-primary"
              />
              <button
                onClick={confirmLocation}
                className="w-full py-3 rounded-full bg-primary text-on-primary font-semibold hover:opacity-90 transition cursor-pointer"
              >
                Continue
              </button>
            </motion.div>
          )}

          {step === STEPS.NOTE && (
            <motion.div
              key="note"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="bg-surface border border-border rounded-2xl p-6"
            >
              <p className="font-mono text-primary text-xs mb-4 uppercase tracking-wide">
                What do you want to remember?
              </p>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Met so many builders today — this is the energy I want to remember…"
                rows={4}
                className="w-full mb-6 bg-surface-2 border border-border rounded-lg px-3 py-2 font-display resize-none focus:outline-none focus:border-primary"
              />
              <button
                onClick={generateMemento}
                className="w-full py-3 rounded-full bg-primary text-on-primary font-semibold hover:opacity-90 transition cursor-pointer"
              >
                Generate Memento
              </button>
              <button
                onClick={() => {
                  setNote("");
                  generateMemento("");
                }}
                className="block mx-auto mt-4 text-sm font-mono text-fg/40 hover:text-fg transition cursor-pointer"
              >
                skip
              </button>
            </motion.div>
          )}

          {step === STEPS.CARD && memory && (
            <motion.div
              key="card"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
            >
              <MemoryCard memory={memory} />
              <div className="flex gap-3 mt-5">
                <button
                  onClick={handleSave}
                  disabled={saveState !== "idle"}
                  className="flex-1 py-3 rounded-full bg-primary text-on-primary font-semibold hover:opacity-90 transition disabled:opacity-60 cursor-pointer"
                >
                  {saveState === "idle" ? "Save My Memento" : "Saved ✓"}
                </button>
                <button
                  onClick={handleShare}
                  className="flex-1 py-3 rounded-full border border-border text-fg font-semibold hover:border-primary transition cursor-pointer"
                >
                  Share Memory
                </button>
              </div>
              {saveState === "saved" && (
                <div className="flex flex-wrap gap-3 mt-3 justify-center items-center font-mono text-xs">
                  <Badge label="Saved" state="ok" />
                  <Badge label="Supabase" state={syncBadge} />
                  {syncBadge === "failed" && (
                    <button onClick={retrySync} className="text-amber underline underline-offset-2 cursor-pointer">
                      retry
                    </button>
                  )}
                  <Badge label="Hedera mint" state={mintBadge} />
                  {mintBadge === "failed" && (
                    <button onClick={retryMint} className="text-amber underline underline-offset-2 cursor-pointer">
                      retry
                    </button>
                  )}
                </div>
              )}
              {saveState === "saved" && (
                <button
                  onClick={onClose}
                  className="w-full mt-4 py-2 text-sm font-mono text-fg/50 hover:text-fg transition cursor-pointer"
                >
                  done — back to gallery
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Badge({ label, state }) {
  const color =
    state === "ok" ? "text-primary border-primary/40" :
    state === "failed" ? "text-red border-red/40" :
    "text-fg/40 border-border";
  const icon = state === "ok" ? "✓" : state === "failed" ? "—" : "…";
  return (
    <span className={`px-2 py-1 rounded-full border ${color}`}>
      {label} {icon}
    </span>
  );
}
