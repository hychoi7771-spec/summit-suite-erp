import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse } from "npm:@lovable.dev/ai-gateway@0.1.16";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["document_type", "title", "date", "category", "account_subject", "items", "bank_name", "bank_account_number", "bank_account_holder"],
  properties: {
    document_type: { type: "string", enum: ["receipt", "quote", "bank_account", "other"] },
    title: { type: ["string", "null"], description: "짧은 지출 제목 (예: 매장 진열소품 구매)" },
    date: { type: ["string", "null"], description: "문서 날짜 YYYY-MM-DD" },
    category: { type: ["string", "null"], enum: ["샘플링", "마케팅", "일반", "출장", "장비", null] },
    account_subject: {
      type: ["string", "null"],
      enum: ["소모품비", "광고선전비", "복리후생비", "여비교통비", "접대비", "지급수수료", "운반비", "통신비", "교육훈련비", "도서인쇄비", "수선비", "지급임차료", "제품개발비", "기타", null],
      description: "실제 지출 목적에 맞는 세부 회계 계정과목",
    },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "amount", "note"],
        properties: {
          name: { type: "string" },
          amount: { type: "integer" },
          note: { type: ["string", "null"] },
        },
      },
    },
    bank_name: { type: ["string", "null"], description: "결제계좌 은행명" },
    bank_account_number: { type: ["string", "null"], description: "결제계좌 번호. 숫자와 하이픈을 유지" },
    bank_account_holder: { type: ["string", "null"], description: "결제계좌 예금주" },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "로그인이 필요합니다." }, 401);
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) return json({ error: "로그인이 필요합니다." }, 401);

    const body = await req.json();
    const image = body?.image;
    const documentText = typeof body?.documentText === "string" ? body.documentText.trim().slice(0, 60_000) : "";
    const mimeType = body?.mimeType;
    const filename = typeof body?.filename === "string" ? body.filename.slice(0, 255) : "document";
    if ((!image || typeof image !== "string") && !documentText) return json({ error: "문서 파일이 없습니다." }, 400);
    if (typeof mimeType !== "string" || (!mimeType.startsWith("image/") && mimeType !== "application/pdf")) {
      return json({ error: "이미지 또는 PDF 파일만 읽을 수 있습니다." }, 400);
    }
    if (documentText && mimeType !== "application/pdf") return json({ error: "문서 텍스트 형식이 올바르지 않습니다." }, 400);

    const filePart = image && typeof image === "string"
      ? mimeType === "application/pdf"
        ? { type: "input_file", filename: filename || "document.pdf", file_data: `data:application/pdf;base64,${image}` }
        : { type: "input_image", image_url: `data:${mimeType};base64,${image}` }
      : null;

    const prompt = "첨부 문서를 영수증(receipt), 견적서(quote), 결제계좌 사본(bank_account), 기타(other)로 구분해줘. 영수증과 견적서는 품목별 이름과 금액(원, 정수), 문서 날짜, 적절한 지출 분류, 세부 회계 계정과목(account_subject), 짧은 한국어 제목을 읽어줘. 계정과목은 실제 지출 목적에 맞춰 허용된 값 중 하나로 선택해줘. 사무·진열·매장 소품은 소모품비, 광고·프로모션은 광고선전비, 직원 식대·선물은 복리후생비, 출장·교통·숙박은 여비교통비, 샘플·시제품·연구개발은 제품개발비로 분류하고 불명확하면 기타로 둬줘. 기존 지출 분류와 계정과목은 서로 독립적으로 판단해줘. 품목이 안 보이면 공급자 또는 상호명과 합계 금액 1줄로 정리해줘. 결제계좌 사본이나 통장 사본은 은행명, 계좌번호, 예금주를 정확히 읽고 items는 빈 배열, account_subject는 null로 둬줘. 해당하지 않는 필드는 null로 반환하고 보이지 않는 정보를 추측하지 마.";
    const content = documentText
      ? [
          { type: "input_text" as const, text: prompt },
          { type: "input_text" as const, text: `다음은 회사 지출 결재용 PDF에서 추출한 텍스트야.\n\n${documentText}` },
        ]
      : [
          { type: "input_text" as const, text: prompt },
          filePart!,
        ];

    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      store: false,
      reasoning: { effort: "low", summary: "auto" },
      include: ["reasoning.encrypted_content"],
      text: { format: { type: "json_schema", name: "expense_document", strict: true, schema } },
      input: [{ role: "user", content }],
    });

    let out = "";
    let contentFiltered = false;
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") out += event.delta;
      if (event.type === "response.incomplete" && event.response.incomplete_details?.reason === "content_filter") contentFiltered = true;
    }
    if (contentFiltered) return json({ error: "AI가 문서의 일부 내용 때문에 자동 인식을 중단했습니다. 직접 입력하거나 이미지로 변환해 다시 시도해주세요." }, 422);
    if (!out.trim()) return json({ error: "문서를 읽지 못했어요. 직접 입력해주세요." }, 422);

    try {
      return json(JSON.parse(out));
    } catch {
      console.error("document scan returned non-JSON output");
      return json({ error: "문서 내용을 확인하지 못했어요. 직접 입력해주세요." }, 422);
    }
  } catch (error) {
    if (error instanceof RateLimitError) return json({ error: "요청이 많아요. 잠시 후 다시 시도해주세요." }, 429);
    if (error instanceof PaymentRequiredError) return json({ error: "AI 사용 크레딧이 부족합니다." }, 402);
    if (error instanceof GatewayError) {
      console.error("document scan gateway error", error.code, error.ids);
      return json({ error: "문서를 읽지 못했어요. 직접 입력해주세요." }, error.httpStatus && error.httpStatus < 500 ? error.httpStatus : 502);
    }
    console.error("document scan error", error);
    return json({ error: "문서를 읽지 못했어요. 직접 입력해주세요." }, 500);
  }
});
