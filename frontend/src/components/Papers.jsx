import { useEffect, useRef, useState } from "react";
import { FileText, Paperclip, Plus, Trash2, Upload } from "lucide-react";
import { del, get, getFile, post, put, uploadFile } from "../lib/api.js";
import { FILE_ACCEPT, FILE_RULES, fileProblem, fileSize, nameWithoutType } from "../lib/files.js";
import { isBuilder } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { useToast } from "./Toast.jsx";
import Field from "./Field.jsx";
import FormError from "./FormError.jsx";
import Modal from "./Modal.jsx";
import Status from "./Status.jsx";

// A checklist of papers, each with a file and a "checked" tick. The same list is used for the papers
// of a land, the drawings of a project and the papers of an approval; give it exactly one of the ids.
//
//   <Papers landId={3} onChanged={reload} />
//   <Papers projectId={5} viewOnly />            a supervisor: look, don't change
//
// Files need the login token, so they can't be opened with a plain link: getFile() fetches the file
// and the page shows it from memory. A photo opens in a popup, a PDF in a new tab.
export default function Papers({ landId, projectId, approvalId, empty = "No papers yet.", viewOnly, onChanged }) {
  const owner = { landId, projectId, approvalId };
  const toast = useToast();
  const picker = useRef(null);            // the hidden file box, shared by every row
  const uploadTo = useRef(null);          // which paper the picked file is for
  const [busyId, setBusyId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [photo, setPhoto] = useState(null); // { title, url } of the photo being looked at
  const [ticks, setTicks] = useState({});   // documentId -> the tick just made, shown before the server answers
  const { data: papers, loading, error, reload } = useLoad(() => get("/documents", owner), [landId, projectId, approvalId]);

  const changed = () => { reload(); onChanged?.(); };

  // The browser keeps an opened file in memory until its address is released
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  if (!papers) return <Status loading={loading} error={error} />;

  function pickFile(paper) {
    uploadTo.current = paper;
    picker.current.value = "";            // so the same file can be picked twice
    picker.current.click();
  }

  async function handlePicked(e) {
    const file = e.target.files[0];
    const paper = uploadTo.current;
    if (!file) return;
    const problem = fileProblem(file);
    if (problem) return toast(problem, true);
    setBusyId(paper.documentId);
    try {
      await uploadFile(`/documents/${paper.documentId}/file`, file);
      toast(`${paper.title} uploaded.`);
      changed();
    } catch (err) {
      toast(err.message, true);
    } finally {
      setBusyId(null);
    }
  }

  async function view(paper) {
    // The tab is opened before the download: opened after it, the browser would block it as a pop-up
    const isPdf = paper.contentType === "application/pdf";
    const tab = isPdf ? window.open("", "_blank") : null;
    if (isPdf && !tab) return toast("Your browser blocked the new tab. Allow pop-ups for this site and try again.", true);
    setBusyId(paper.documentId);
    try {
      const url = URL.createObjectURL(await getFile(`/documents/${paper.documentId}/file`));
      if (tab) {
        tab.location.href = url;
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } else {
        setPhoto({ title: paper.title, url });
      }
    } catch (err) {
      tab?.close();
      toast(err.message, true);
    } finally {
      setBusyId(null);
    }
  }

  async function setChecked(paper, isVerified) {
    setTicks({ ...ticks, [paper.documentId]: isVerified });
    try {
      await put("/documents/" + paper.documentId, { title: paper.title, isVerified });
      changed();
    } catch (err) {
      setTicks((now) => ({ ...now, [paper.documentId]: paper.isVerified })); // not saved: back to how it was
      toast(err.message, true);
    }
  }

  async function remove(paper) {
    if (!window.confirm(`Remove “${paper.title}”${paper.fileName ? " and its file" : ""}? This can't be undone.`)) return;
    try {
      await del("/documents/" + paper.documentId);
      toast(`${paper.title} removed.`);
      changed();
    } catch (err) {
      toast(err.message, true);
    }
  }

  return (
    <div>
      {papers.length === 0 && <p className="muted">{empty}</p>}
      {papers.map((p) => (
        <div key={p.documentId} className="paper">
          {/* The tick means: read, complete and in order */}
          {viewOnly ? <FileText size={18} aria-hidden="true" /> : (
            <label className="paper-tick" title="Tick when you have checked this paper">
              <input type="checkbox" checked={ticks[p.documentId] ?? p.isVerified} onChange={(e) => setChecked(p, e.target.checked)} />
              <span className="visually-hidden">{p.title} is checked</span>
            </label>
          )}
          <div className="paper-name">
            <b>{p.title}</b>
            {p.fileName
              ? <button type="button" className="btn-link small" onClick={() => view(p)} disabled={busyId === p.documentId}>
                  <Paperclip size={13} aria-hidden="true" /><span className="paper-file">{busyId === p.documentId ? "Please wait…" : p.fileName}</span>
                  <span className="muted nowrap">{fileSize(p.fileSize)}</span>
                </button>
              : <span className="muted small">{busyId === p.documentId ? "Uploading…" : "No file yet"}</span>}
          </div>
          {!viewOnly && (
            <button type="button" className="btn btn-light btn-sm" onClick={() => pickFile(p)} disabled={busyId === p.documentId}
              aria-label={`${p.fileName ? "Replace the file of" : "Upload"} ${p.title}`}>
              <Upload size={14} aria-hidden="true" />{p.fileName ? "Replace" : "Upload"}
            </button>
          )}
          {!viewOnly && isBuilder() && (
            <button type="button" className="icon-btn" onClick={() => remove(p)} aria-label={`Remove ${p.title}`} title="Remove">
              <Trash2 size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      ))}

      {!viewOnly && (
        <>
          <input ref={picker} type="file" accept={FILE_ACCEPT} onChange={handlePicked} hidden />
          {adding
            ? <AddPaper owner={owner} onCancel={() => setAdding(false)} onSaved={() => { setAdding(false); changed(); }} />
            : <button type="button" className="btn btn-light btn-sm paper-add" onClick={() => setAdding(true)}><Plus size={15} aria-hidden="true" />Add a paper</button>}
        </>
      )}

      {photo && (
        <Modal title={photo.title} photo onClose={() => setPhoto(null)}>
          <img className="paper-photo" src={photo.url} alt={photo.title} />
        </Modal>
      )}
    </div>
  );
}

// A new line in the list: its name and, if it is at hand, its file. Picking a file fills in the name.
function AddPaper({ owner, onSaved, onCancel }) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function pick(e) {
    const picked = e.target.files[0] || null;
    const problem = picked ? fileProblem(picked) : "";
    setError(problem);
    setFile(problem ? null : picked);
    if (problem) e.target.value = "";
    else if (picked && !title.trim()) setTitle(nameWithoutType(picked.name).slice(0, 100));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await post("/documents", { ...owner, title: title.trim() });
      if (file) await uploadFile(`/documents/${result.id}/file`, file);
      toast(`${title.trim()} added.`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="paper-new m-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <Field label="File" hint={FILE_RULES}>
          <input type="file" name="file" accept={FILE_ACCEPT} onChange={pick} />
        </Field>
        <Field label="Name" required>
          <input name="title" value={title} onChange={(e) => { setTitle(e.target.value); setError(""); }} maxLength={100} required autoComplete="off" placeholder="e.g. Ground floor plan…" />
        </Field>
      </div>
      <FormError>{error}</FormError>
      <div className="form-actions">
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Add paper"}</button>
      </div>
    </form>
  );
}
