import { NextResponse } from "next/server";
import mammoth from "mammoth";

export const runtime = "nodejs";
export const maxDuration = 60;

const styles: Record<string, string> = {
  executive: "경영진이 빠르게 판단할 수 있도록 결론, 영향, 리스크를 우선해 정리",
  action: "결정 사항, 담당자, 기한, 후속 행동을 중심으로 정리",
  detailed: "주요 논의의 흐름과 근거, 이견까지 맥락을 보존해 상세히 정리",
};
const lengths: Record<string, string> = { short: "약 1페이지 분량으로 매우 간결하게", medium: "약 2페이지 분량으로 균형 있게", long: "3페이지 이상으로 충분히 상세하게" };

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    const pasted = String(form.get("transcript") || "").trim();
    const provider = String(form.get("provider") || "");
    const modelLabel = String(form.get("model") || "").trim();
    const apiKey = String(form.get("apiKey") || "").trim();
    const style = styles[String(form.get("style"))] || styles.action;
    const length = lengths[String(form.get("length"))] || lengths.medium;

    if (!apiKey) return NextResponse.json({ error: "API 키를 입력해 주세요." }, { status: 400 });
    let transcript = pasted;
    if (file instanceof File && file.size) {
      if (!file.name.toLowerCase().endsWith(".docx")) return NextResponse.json({ error: ".docx 파일만 사용할 수 있습니다." }, { status: 400 });
      if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "파일은 10MB 이하여야 합니다." }, { status: 400 });
      transcript = (await mammoth.extractRawText({ buffer: Buffer.from(await file.arrayBuffer()) })).value.trim();
    }
    if (!transcript) return NextResponse.json({ error: "회의록 파일 또는 전문을 입력해 주세요." }, { status: 400 });

    const prompt = `당신은 실무 회의 보고서 작성 전문가입니다. 원문에 없는 사실을 만들지 마세요. ${style}하세요. ${length} 작성하세요. 반드시 한국어 마크다운으로 작성하고 다음 구조를 사용하세요:\n# 회의 요약\n## 핵심 논의\n## 결정 사항\n## 액션 아이템\n| 담당자 | 할 일 | 기한 |\n| --- | --- | --- |\n## 남은 쟁점\n담당자나 기한이 불명확하면 '미정'으로 표시하세요.`;
    const summary = provider === "openai" ? await openAI(apiKey, modelLabel, prompt, transcript) : await gemini(apiKey, modelLabel, prompt, transcript);
    return NextResponse.json({ summary });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "요약 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}

async function openAI(key: string, modelLabel: string, instructions: string, input: string) {
  const model = modelLabel.toLowerCase() === "luna" ? "luna" : modelLabel;
  const response = await fetch("https://api.openai.com/v1/responses", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ model, instructions, input }) });
  const data = await response.json() as { output_text?: string; error?: { message?: string } };
  if (!response.ok) throw new Error(data.error?.message || "OpenAI 요청에 실패했습니다.");
  if (!data.output_text) throw new Error("OpenAI가 빈 응답을 반환했습니다.");
  return data.output_text;
}

async function gemini(key: string, modelLabel: string, instructions: string, input: string) {
  const model = modelLabel.toLowerCase().replaceAll(" ", "-");
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify({ systemInstruction: { parts: [{ text: instructions }] }, contents: [{ parts: [{ text: input }] }] }) });
  const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; error?: { message?: string } };
  if (!response.ok) throw new Error(data.error?.message || "Gemini 요청에 실패했습니다.");
  const text = data.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
  if (!text) throw new Error("Gemini가 빈 응답을 반환했습니다.");
  return text;
}
