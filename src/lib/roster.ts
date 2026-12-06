// 명단 CSV 읽기·검사 (서버/브라우저 어디서든 쓸 수 있는 순수 함수)

export type RosterRow = {
  line: number; // 파일 안의 줄 번호 (머리글이 1줄)
  name: string;
  org: string;
  phone: string;
  errors: string[];
};

export type RosterResult =
  | { ok: false; error: string }
  | { ok: true; rows: RosterRow[]; errorCount: number };

/** UTF-8을 먼저 시도하고, 깨지면 EUC-KR(CP949)로 읽는다. UTF-8 BOM은 자동 제거. */
export function decodeCsv(buf: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("euc-kr").decode(buf);
  }
}

/** 따옴표("...")와 쉼표·줄바꿈이 섞인 CSV를 2차원 배열로 바꾼다. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

const norm = (s: string) => s.replace(/\s/g, "");
export const keyOf = (name: string, phone: string) => `${name}\u0000${phone}`;

/**
 * 명단 CSV를 검사한다.
 * existing: 이 과정에 이미 저장된 (이름+뒷자리) 키 모음
 */
export function checkRoster(text: string, existing: Set<string>): RosterResult {
  const table = parseCsv(text);
  if (table.length === 0) return { ok: false, error: "파일이 비어 있습니다." };

  const header = table[0].map(norm);
  const iName = header.indexOf("이름");
  const iOrg = header.indexOf("소속");
  const iPhone = header.indexOf("연락처뒷4자리");
  if (iName < 0 || iOrg < 0 || iPhone < 0) {
    return {
      ok: false,
      error: "첫 줄이 '이름, 소속, 연락처뒷4자리' 순서의 머리글이어야 합니다. 파일 형식을 확인해 주세요.",
    };
  }

  const rows: RosterRow[] = [];
  const seen = new Map<string, number>();

  table.slice(1).forEach((cells, idx) => {
    if (cells.every((c) => c.trim() === "")) return; // 빈 줄은 건너뜀
    const line = idx + 2;
    const name = (cells[iName] ?? "").trim();
    const org = (cells[iOrg] ?? "").trim();
    const phone = (cells[iPhone] ?? "").trim();
    const errors: string[] = [];

    if (!name) errors.push("이름이 비어 있습니다");
    if (!org) errors.push("소속이 비어 있습니다");
    if (!phone) errors.push("연락처 뒷자리가 비어 있습니다");
    else if (!/^\d{4}$/.test(phone)) {
      errors.push(
        /^\d{1,3}$/.test(phone)
          ? "연락처 뒷자리가 4자리가 아닙니다 (엑셀에서 앞의 0이 사라졌을 수 있습니다)"
          : "연락처 뒷자리는 숫자 4자리여야 합니다",
      );
    }

    if (name && /^\d{4}$/.test(phone)) {
      const key = keyOf(name, phone);
      const first = seen.get(key);
      if (first !== undefined) errors.push(`파일 안에서 ${first}번째 줄과 이름·뒷자리가 같습니다`);
      else seen.set(key, line);
      if (existing.has(key)) errors.push("이 과정에 이미 등록된 교육생입니다");
    }

    rows.push({ line, name, org, phone, errors });
  });

  if (rows.length === 0) return { ok: false, error: "교육생 행이 없습니다." };
  if (rows.length > 2000) return { ok: false, error: "한 번에 2,000명까지만 올릴 수 있습니다." };

  return { ok: true, rows, errorCount: rows.filter((r) => r.errors.length > 0).length };
}
