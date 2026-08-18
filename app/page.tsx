"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";

type Provider = "openai" | "gemini";
type Style = "executive" | "action" | "detailed";
const defaults = { openai: "Luna", gemini: "Gemini 3.5 Flash-Lite" };

export default function Home() {
  const [step, setStep] = useState(1);
  const [provider, setProvider] = useState<Provider>("openai");
  const [model, setModel] = useState(defaults.openai);
  const [apiKey, setApiKey] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState("");
  const [style, setStyle] = useState<Style>("action");
  const [length, setLength] = useState("medium");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const inputReady = Boolean(apiKey.trim() && (file || transcript.trim()));

  function switchProvider(next: Provider) {
    setProvider(next); setModel(defaults[next]); setApiKey("");
  }

  async function summarize() {
    setLoading(true); setError("");
    const form = new FormData();
    form.append("provider", provider); form.append("model", model); form.append("apiKey", apiKey);
    form.append("transcript", transcript); form.append("style", style); form.append("length", length);
    if (file) form.append("file", file);
    try {
      const response = await fetch("/api/summarize", { method: "POST", body: form });
      const data = await response.json() as { summary?: string; error?: string };
      if (!response.ok || !data.summary) throw new Error(data.error || "요약에 실패했습니다.");
      setResult(data.summary); setStep(3);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "오류가 발생했습니다."); }
    finally { setLoading(false); }
  }

  function download() {
    const blob = new Blob([result], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "meeting-summary.md"; anchor.click(); URL.revokeObjectURL(url);
  }

  return <main>
    <header className="topbar">
      <button className="brand" onClick={() => setStep(1)}><span>M</span>Minute</button>
      <div className="privacy"><i /> API 키와 회의록은 저장되지 않습니다</div>
    </header>

    <nav className="progress" aria-label="진행 단계">
      {[{n:1,t:"Input",d:"자료 입력"},{n:2,t:"Process",d:"요약 설정"},{n:3,t:"Output",d:"보고서 확인"}].map((item, index) => <div key={item.n} className={`progress-item ${step === item.n ? "active" : ""} ${step > item.n ? "done" : ""}`}>
        <button onClick={() => (item.n < step || (item.n === 2 && inputReady)) && setStep(item.n)}><span>{step > item.n ? "✓" : item.n}</span><b>{item.t}</b><small>{item.d}</small></button>{index < 2 && <i />}
      </div>)}
    </nav>

    <section className="stage-shell">
      {step === 1 && <div className="stage">
        <div className="stage-intro"><p>STEP 01</p><h1>회의 자료를<br />준비해 주세요.</h1><span>AI 엔진과 모델을 선택하고 회의록 파일을 올리거나 전문을 붙여넣으세요.</span></div>
        <div className="panel input-panel">
          <label>AI 엔진</label><div className="toggle">{(["openai","gemini"] as Provider[]).map(p => <button className={provider === p ? "active" : ""} onClick={() => switchProvider(p)} key={p}>{p === "openai" ? "✣ OpenAI" : "✦ Gemini"}</button>)}</div>
          <div className="field-row"><div><label htmlFor="model">모델</label><input id="model" value={model} onChange={e => setModel(e.target.value)} /></div><div><label htmlFor="key">API 키</label><input id="key" type="password" autoComplete="off" placeholder="API 키 입력" value={apiKey} onChange={e => setApiKey(e.target.value)} /></div></div>
          <div className="divider"><span>회의록 입력</span></div>
          <label className={`drop ${file ? "selected" : ""}`}><input type="file" accept=".docx" onChange={e => setFile(e.target.files?.[0] || null)} /><span>{file ? "✓" : "↥"}</span><b>{file ? file.name : "DOCX 파일 선택"}</b><small>{file ? "클릭해서 파일 교체" : "최대 10MB"}</small></label>
          <div className="or"><span>또는</span></div>
          <textarea placeholder="회의록 전문을 여기에 붙여넣으세요…" value={transcript} onChange={e => setTranscript(e.target.value)} />
          <div className="actions end"><button className="primary" disabled={!inputReady} onClick={() => setStep(2)}>다음 단계 <span>→</span></button></div>
        </div>
      </div>}

      {step === 2 && <div className="stage">
        <div className="stage-intro"><p>STEP 02</p><h1>보고서의<br />모양을 정하세요.</h1><span>회의 목적에 맞는 요약 스타일과 필요한 상세도를 선택할 수 있습니다.</span><div className="source-card"><b>{file?.name || "붙여넣은 회의록"}</b><small>{provider === "openai" ? "OpenAI" : "Gemini"} · {model}</small></div></div>
        <div className="panel process-panel">
          <label>요약 스타일</label><div className="style-grid">
            {([{id:"executive",icon:"◫",title:"경영진 브리프",copy:"핵심 결론과 리스크 중심"},{id:"action",icon:"✓",title:"실행 중심",copy:"결정 사항과 할 일 중심"},{id:"detailed",icon:"≡",title:"상세 회의록",copy:"논의 흐름과 맥락 포함"}] as const).map(item => <button key={item.id} className={style === item.id ? "active" : ""} onClick={() => setStyle(item.id)}><span>{item.icon}</span><b>{item.title}</b><small>{item.copy}</small></button>)}
          </div>
          <label>출력 분량</label><div className="length-options">{[["short","짧게","약 1페이지"],["medium","보통","약 2페이지"],["long","상세하게","3페이지 이상"]].map(item => <button key={item[0]} className={length === item[0] ? "active" : ""} onClick={() => setLength(item[0])}><i /> <b>{item[1]}</b><small>{item[2]}</small></button>)}</div>
          {error && <p className="error">{error}</p>}
          <div className="actions"><button className="secondary" onClick={() => setStep(1)}>← 이전</button><button className="primary" onClick={summarize} disabled={loading}>{loading ? <><i className="spinner" /> 보고서 작성 중</> : <>요약 보고서 만들기 <span>→</span></>}</button></div>
        </div>
      </div>}

      {step === 3 && <div className="output-stage">
        <div className="output-head"><div><p>STEP 03 · COMPLETE</p><h1>회의 보고서가<br />완성되었습니다.</h1></div><div className="output-actions"><button className="secondary" onClick={() => navigator.clipboard.writeText(result)}>복사</button><button className="primary" onClick={download}>↓ Markdown 다운로드</button></div></div>
        <article className="report"><ReactMarkdown>{result}</ReactMarkdown></article>
        <div className="actions output-bottom"><button className="secondary" onClick={() => setStep(2)}>← 설정 수정</button><button className="text-button" onClick={() => { setResult(""); setFile(null); setTranscript(""); setStep(1); }}>새 회의록 요약</button></div>
      </div>}
    </section>
  </main>;
}
