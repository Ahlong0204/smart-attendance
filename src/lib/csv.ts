// CSV 만들기: 엑셀에서 한글이 깨지지 않도록 UTF-8 BOM을 붙이고, 줄바꿈은 CRLF로 한다.
const BOM = "﻿";

/** 엑셀 수식 주입 방지: = + - @ 로 시작하는 글자는 앞에 ' 를 붙여 수식으로 해석되지 않게 한다. */
export function safeText(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

/** 엑셀이 앞자리 0을 지우지 않도록 숫자 4자리를 ="0042" 형태로 쓴다. (숫자 4자리가 아니면 일반 글자로 처리) */
export function keepDigits(v: string): string {
  return /^\d{1,10}$/.test(v) ? `="${v}"` : safeText(v);
}

function cell(v: string): string {
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCsv(rows: string[][]): string {
  return BOM + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
