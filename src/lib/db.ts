import "server-only";

const PAGE = 1000; // Supabase는 한 번에 최대 1,000행만 돌려준다

/**
 * 1,000행이 넘는 결과도 빠짐없이 가져온다.
 * build(from, to)는 같은 조건에 .order(고유 열).range(from, to)를 붙여 돌려줘야 한다.
 */
export async function fetchAll<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { code?: string; message: string } | null }>,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw new Error(`조회 실패: ${error.code ?? ""} ${error.message}`);
    all.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return all;
}
