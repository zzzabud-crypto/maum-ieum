"use client";

import { ChangeEvent, FormEvent, useMemo, useState } from "react";
import type { ClassroomData, Student, StudentRosterEntry } from "../lib/domain";

const quickSizes = [10, 15, 20, 25, 30];
const inactiveValues = new Set(["false", "0", "중지", "미사용", "비활성", "아니오", "n", "no"]);

function activeFromText(value: string) {
  return !inactiveValues.has(value.trim().toLowerCase());
}

function parseRoster(text: string, existingIds: Set<string>) {
  const errors: string[] = [];
  const rows: StudentRosterEntry[] = [];
  const seen = new Set<string>();
  text.split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return;
    const [rawId = "", rawName = "", rawPin = "", rawActive = "사용"] = line.split(/[,\t]/).map((value) => value.trim());
    const id = rawId.toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9_-]{2,20}$/.test(id)) errors.push(`${index + 1}줄 학생번호는 영문·숫자 2~20자로 적어 주세요.`);
    if (!rawName || rawName.length > 40) errors.push(`${index + 1}줄 표시 이름은 1~40자로 적어 주세요.`);
    if (!existingIds.has(id) && !/^\d{4,12}$/.test(rawPin)) errors.push(`${index + 1}줄 신규 학생 PIN은 숫자 4~12자리여야 합니다.`);
    if (rawPin && !/^\d{4,12}$/.test(rawPin)) errors.push(`${index + 1}줄 PIN은 숫자 4~12자리여야 합니다.`);
    if (seen.has(id)) errors.push(`${index + 1}줄 같은 학생번호가 중복되었습니다.`);
    seen.add(id);
    rows.push({ id, displayName: rawName, pin: rawPin || undefined, active: activeFromText(rawActive) });
  });
  if (!rows.length) errors.push("입력한 학생이 없습니다.");
  if (rows.length > 40) errors.push("한 번에 최대 40명까지 입력할 수 있습니다.");
  return { rows, errors };
}

function makeTemplate(size: number, students: Student[]) {
  const current = [...students].sort((a, b) => a.id.localeCompare(b.id));
  const used = new Set(current.map((student) => student.id));
  const rows: StudentRosterEntry[] = [];
  let candidate = 1;
  for (let index = 0; index < size; index += 1) {
    const existing = current[index];
    if (existing) {
      rows.push({ id: existing.id, displayName: existing.displayName, active: existing.active });
      continue;
    }
    while (used.has(`S${String(candidate).padStart(2, "0")}`)) candidate += 1;
    const id = `S${String(candidate).padStart(2, "0")}`;
    used.add(id);
    rows.push({ id, displayName: `학생 ${String(index + 1).padStart(2, "0")}`, pin: String(1001 + index), active: true });
    candidate += 1;
  }
  return rows;
}

function rosterText(rows: StudentRosterEntry[]) {
  return rows.map((row) => [row.id, row.displayName, row.pin ?? "", row.active ? "사용" : "중지"].join(", ")).join("\n");
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[\s_-]/g, "");
}

const headerAliases = {
  id: ["학생번호", "번호", "studentid", "id"],
  name: ["표시이름", "학생명", "이름", "displayname", "name"],
  pin: ["pin", "비밀번호", "초기pin", "초기비밀번호"],
  active: ["사용여부", "active", "활성", "상태"],
};

function cell(row: Record<string, unknown>, aliases: string[]) {
  for (const [key, value] of Object.entries(row)) {
    if (aliases.includes(normalizeHeader(key))) return String(value ?? "").trim();
  }
  return "";
}

export function ClassRosterDashboard({
  data,
  saving,
  onSave,
}: {
  data: ClassroomData;
  saving: boolean;
  onSave: (students: StudentRosterEntry[]) => Promise<boolean>;
}) {
  const initialSize = Math.min(40, Math.max(data.students.length, 20));
  const [selectedSize, setSelectedSize] = useState(initialSize);
  const [customSize, setCustomSize] = useState(initialSize);
  const [input, setInput] = useState(() => rosterText(makeTemplate(initialSize, data.students)));
  const [message, setMessage] = useState("");
  const [readingFile, setReadingFile] = useState(false);
  const existingIds = useMemo(() => new Set(data.students.map((student) => student.id)), [data.students]);
  const preview = useMemo(() => parseRoster(input, existingIds), [existingIds, input]);

  function chooseSize(size: number) {
    const safeSize = Math.min(40, Math.max(1, Math.round(size || 1)));
    setSelectedSize(safeSize);
    setCustomSize(safeSize);
    setInput(rosterText(makeTemplate(safeSize, data.students)));
    setMessage(`${safeSize}명 명단 틀을 만들었습니다. 이름과 신규 PIN을 확인한 뒤 저장하세요.`);
  }

  async function importSpreadsheet(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setMessage("엑셀 파일은 5MB 이하로 올려 주세요.");
      return;
    }
    setReadingFile(true);
    setMessage("");
    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!worksheet) throw new Error("첫 번째 시트를 읽을 수 없습니다.");
      const sheetRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: "", raw: false });
      const nonEmptyRows = sheetRows.filter((row) => Object.values(row).some((value) => String(value).trim()));
      if (!nonEmptyRows.length) throw new Error("엑셀에 학생 명단이 없습니다.");
      const headers = Object.keys(nonEmptyRows[0]).map(normalizeHeader);
      if (!headerAliases.id.some((name) => headers.includes(name)) || !headerAliases.name.some((name) => headers.includes(name))) {
        throw new Error("첫 행에 ‘학생번호’와 ‘표시 이름’ 열이 필요합니다.");
      }
      if (nonEmptyRows.length > 40) throw new Error("한 번에 최대 40명까지 가져올 수 있습니다.");
      const imported = nonEmptyRows.map((row) => ({
        id: cell(row, headerAliases.id).toUpperCase().replace(/\s+/g, ""),
        displayName: cell(row, headerAliases.name),
        pin: cell(row, headerAliases.pin) || undefined,
        active: activeFromText(cell(row, headerAliases.active) || "사용"),
      }));
      setInput(rosterText(imported));
      setSelectedSize(imported.length);
      setCustomSize(imported.length);
      setMessage(`엑셀에서 ${imported.length}명 명단을 불러왔습니다. 오류 표시를 확인한 뒤 저장하세요.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "엑셀 파일을 읽지 못했습니다.");
    } finally {
      setReadingFile(false);
    }
  }

  async function downloadTemplate() {
    setReadingFile(true);
    try {
      const XLSX = await import("xlsx");
      const rows = makeTemplate(selectedSize, data.students).map((entry) => ({
        학생번호: entry.id,
        "표시 이름": entry.displayName,
        PIN: entry.pin ?? "",
        사용여부: entry.active ? "사용" : "중지",
      }));
      const worksheet = XLSX.utils.json_to_sheet(rows);
      worksheet["!cols"] = [{ wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 12 }];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "학급명단");
      XLSX.writeFile(workbook, `마음이음_학급명단_${selectedSize}명.xlsx`, { compression: true });
      setMessage(`${selectedSize}명용 엑셀 양식을 내려받았습니다.`);
    } catch {
      setMessage("엑셀 양식을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setReadingFile(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (preview.errors.length) {
      setMessage(preview.errors[0]);
      return;
    }
    const saved = await onSave(preview.rows);
    if (saved) setMessage(`${preview.rows.length}명의 명단을 반영했습니다.`);
  }

  return (
    <section className="roster-dashboard">
      <article className="panel roster-intro">
        <div><p className="eyebrow">🔒 교사 계정 전용</p><h2>학급 아동 명단 입력</h2><p>인원 버튼으로 명단 틀을 만들거나 엑셀 파일을 불러오세요. 파일은 브라우저에서만 읽고, 검토한 명단만 저장합니다.</p></div>
        <div className="roster-count"><strong>{data.students.filter((student) => student.active).length}</strong><span>현재 학생</span></div>
      </article>

      <section className="roster-setup-grid">
        <article className="panel quick-roster-card">
          <p className="eyebrow">탭해서 바로 설정</p><h2>학급 인원 선택</h2>
          <div className="quick-size-buttons">{quickSizes.map((size) => <button key={size} type="button" className={selectedSize === size ? "active" : ""} onClick={() => chooseSize(size)}>{size}명</button>)}</div>
          <div className="custom-size-row"><label>직접 입력<input type="number" min="1" max="40" value={customSize} onChange={(event) => setCustomSize(Number(event.target.value))} /></label><button type="button" className="outline-button" onClick={() => chooseSize(customSize)}>명단 틀 만들기</button></div>
          <small>버튼은 입력 틀만 만들며 기존 학생을 자동 삭제하지 않습니다.</small>
        </article>
        <article className="panel excel-roster-card">
          <p className="eyebrow">Excel · CSV</p><h2>파일로 명단 업데이트</h2><p>첫 행에 학생번호, 표시 이름, PIN, 사용여부를 적어 주세요.</p>
          <div className="excel-actions"><label className="file-upload-button" htmlFor="roster-excel-upload">{readingFile ? "파일 처리 중…" : "엑셀 파일 불러오기"}</label><input id="roster-excel-upload" className="visually-hidden-file" type="file" accept=".xlsx,.xls,.csv" onChange={(event) => void importSpreadsheet(event)} disabled={readingFile || saving} /><button type="button" className="outline-button" onClick={() => void downloadTemplate()} disabled={readingFile}>엑셀 양식 내려받기</button></div>
          <small>기존 학생은 PIN을 비우면 현재 PIN이 유지됩니다.</small>
        </article>
      </section>

      <section className="roster-layout">
        <form className="panel roster-form" onSubmit={submit}>
          <div className="panel-heading"><div><p className="eyebrow">쉼표 또는 탭으로 구분</p><h2>학생번호, 표시 이름, PIN, 사용여부</h2></div><span>{preview.rows.length}명 미리보기</span></div>
          <textarea value={input} onChange={(event) => setInput(event.target.value)} rows={14} placeholder={'S01, 김마음, 1001, 사용\nS02, 이이음, 1002, 사용'} spellCheck={false} />
          <div className="roster-help"><span>신규 학생: PIN 필수</span><span>기존 학생: PIN을 비우면 기존 PIN 유지</span><span>중지하려면 사용여부에 ‘중지’ 입력</span></div>
          {preview.errors.length > 0 && input.trim() && <ul className="roster-errors">{preview.errors.slice(0, 5).map((error) => <li key={error}>{error}</li>)}</ul>}
          {message && <p className="inline-notice" role="status">{message}</p>}
          <button className="teacher-primary" disabled={saving || readingFile || preview.errors.length > 0}>{saving ? "저장 중…" : `${preview.rows.length}명 명단 저장`}</button>
        </form>

        <article className="panel roster-current">
          <div className="panel-heading"><div><p className="eyebrow">현재 등록 명단</p><h2>학생 계정 확인</h2></div><span>{data.students.length}명</span></div>
          <div className="roster-list">
            {data.students.map((student) => <div key={student.id}><span className="praise-avatar">{student.id.slice(-2)}</span><p><strong>{student.displayName}</strong><small>{student.id}</small></p><i className={student.active ? "active" : "inactive"}>{student.active ? "사용" : "중지"}</i></div>)}
          </div>
        </article>
      </section>
    </section>
  );
}
