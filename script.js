import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getFirestore, collection, addDoc, onSnapshot, doc, updateDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBcRR974zChUPmgXoH3CmXDxknQFj21mFg",
  authDomain: "uesi-fis-prayer.firebaseapp.com",
  projectId: "uesi-fis-prayer",
  storageBucket: "uesi-fis-prayer.firebasestorage.app",
  messagingSenderId: "473739788147",
  appId: "1:473739788147:web:fb791c8dbc1637b395cf06",
  measurementId: "G-9MQJR7SG7S"
};
const OWNER_UID = "mxXEMl3J6dWr9ry6pg8kaa4Ce3A2";
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = id => document.getElementById(id);
const form = $("requestForm"), requestType = $("requestType"), prayerMonth = $("prayerMonth");
const formMsg = $("formMsg"), submitBtn = $("submitBtn"), viewYear = $("viewYear"), viewMonth = $("viewMonth");
const reportMonth = $("reportMonth"), reportTables = $("reportTables"), viewBtn = $("viewBtn"), printBtn = $("printBtn"), modeNote = $("modeNote");
const ownerLoginForm = $("ownerLoginForm"), ownerCredentials = $("ownerCredentials"), ownerEmail = $("ownerEmail");
const ownerPassword = $("ownerPassword"), ownerLoginBtn = $("ownerLoginBtn"), ownerLogoutBtn = $("ownerLogoutBtn");
const ownerMsg = $("ownerMsg"), ownerStatus = $("ownerStatus");
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const today = new Date(), currentMonth = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}`;
prayerMonth.value = currentMonth;

let currentUser = null, isOwner = false, requests = [], stopListener = null, anonymousPending = false;

function message(el, text, type="") { el.textContent = text; el.className = `msg ${type}`.trim(); }
function esc(v) { return String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c])); }
function fmt(v) { return esc(v).replace(/\r?\n/g,"<br>"); }
function pointItems(value) {
  if (Array.isArray(value)) return value.map(x=>String(x).trim()).filter(Boolean);
  return String(value ?? "").split(/\r?\n/).map(x=>x.replace(/^\s*[-•*]\s*/,"").trim()).filter(Boolean);
}
function formatPoints(value) {
  const items=pointItems(value);
  return items.length ? `<ul class="report-points">${items.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>` : "—";
}
function addPointInput(container, value="") {
  const row=document.createElement("div"); row.className="point-input-row";
  const input=document.createElement("input"); input.type="text"; input.className="point-input"; input.maxLength=250;
  input.placeholder=container.dataset.placeholder || "Enter a point"; input.value=value;
  const remove=document.createElement("button"); remove.type="button"; remove.className="btn-remove-point"; remove.textContent="Remove"; remove.setAttribute("aria-label","Remove this point");
  remove.addEventListener("click",()=>{ if(container.querySelectorAll(".point-input-row").length>1) row.remove(); else input.value=""; });
  row.append(input,remove); container.append(row);
}
function getPoints(id) {
  return [...$(id).querySelectorAll(".point-input")].map(x=>x.value.trim()).filter(Boolean).join("\n");
}
function resetPointLists() {
  ["personalPraisingList","personalPrayerList","regionPraisingList","regionPrayerList"].forEach(id=>{ const c=$(id); if(c){c.innerHTML="";addPointInput(c);} });
}
document.querySelectorAll("[data-add-point]").forEach(btn=>btn.addEventListener("click",()=>addPointInput($(btn.dataset.addPoint))));
resetPointLists();

function initFilters() {
  viewYear.innerHTML = `<option value="${today.getFullYear()}">${today.getFullYear()}</option>`;
  viewMonth.innerHTML = MONTHS.map((m,i)=>`<option value="${String(i+1).padStart(2,"0")}">${m}</option>`).join("");
  viewMonth.value = String(today.getMonth()+1).padStart(2,"0");
}
function refreshYears() {
  const selected = viewYear.value, years = new Set([today.getFullYear()]);
  requests.forEach(r=>{ if (/^\d{4}-\d{2}$/.test(r.month||"")) years.add(Number(r.month.slice(0,4))); });
  viewYear.innerHTML = [...years].sort((a,b)=>b-a).map(y=>`<option value="${y}">${y}</option>`).join("");
  viewYear.value = [...years].some(y=>String(y)===selected) ? selected : String(today.getFullYear());
}
function table(title, rows, cols) {
  let out = `<h3 class="report-section-title">${esc(title)}</h3><div class="table-scroll"><table class="report-table"><thead><tr><th>S. No.</th>${cols.map(c=>`<th>${esc(c.label)}</th>`).join("")}${isOwner?"<th>Owner Actions</th>":""}</tr></thead><tbody>`;
  if (!rows.length) out += `<tr><td class="empty" colspan="${cols.length+1+(isOwner?1:0)}">No requests submitted.</td></tr>`;
  rows.forEach((r,i)=>{
    out += `<tr><td>${i+1}</td>${cols.map(c=>`<td class="cell-text">${["praising","prayer"].includes(c.key)?formatPoints(r[c.key]):fmt(r[c.key]||"—")}</td>`).join("")}`;
    if (isOwner) out += `<td class="owner-actions"><button class="table-action edit-request" data-id="${esc(r.id)}" type="button">Edit</button><button class="table-action delete-request" data-id="${esc(r.id)}" type="button">Delete</button></td>`;
    out += "</tr>";
  });
  return out+"</tbody></table></div>";
}
function render() {
  if (!viewYear.value || !viewMonth.value) return;
  const month = `${viewYear.value}-${viewMonth.value}`, rows = requests.filter(r=>r.month===month);
  reportMonth.textContent = `${MONTHS[Number(viewMonth.value)-1]} ${viewYear.value}`;
  reportTables.innerHTML =
    table("1. Personal Prayer Points",rows.filter(r=>r.type==="Personal"),[
      {key:"fullName",label:"Full Name"},{key:"category",label:"Category"},{key:"nativeCountry",label:"Native Country"},
      {key:"currentCity",label:"Current City in India"},{key:"course",label:"Course / Designation"},
      {key:"praising",label:"Praising Points"},{key:"prayer",label:"Prayer Points"}]) +
    table("2. Region Prayer Points",rows.filter(r=>r.type==="Region"),[
      {key:"state",label:"State"},{key:"city",label:"City"},{key:"praising",label:"Praising Points"},
      {key:"prayer",label:"Prayer Points"},{key:"submittedBy",label:"Submitted By"}]);
}
function updateOwnerUI() {
  ownerCredentials.hidden = isOwner;
  ownerLogoutBtn.hidden = !isOwner;
  ownerStatus.textContent = isOwner ? "Owner signed in. Edit and Delete controls are enabled." : "Audience view is active. Only the owner can edit or delete requests.";
  ownerStatus.classList.toggle("owner-active",isOwner);
  render();
}
function subscribe() {
  if (stopListener) stopListener();
  stopListener = onSnapshot(collection(db,"prayerRequests"),snap=>{
    requests = snap.docs.map(d=>({id:d.id,...d.data()}));
    requests.sort((a,b)=>String(b.month||"").localeCompare(String(a.month||"")));
    refreshYears(); render();
    modeNote.textContent = "Connected to the shared UESI FIS database. Requests are shared with website visitors.";
  },err=>{
    console.error(err);
    modeNote.textContent = "Unable to load shared requests. Check Firebase Firestore Rules and Authorized Domains.";
    message(formMsg,"Could not load requests. Please check Firebase settings.","err");
  });
}
onAuthStateChanged(auth,async user=>{
  if (!user) {
    if (anonymousPending) return;
    anonymousPending = true;
    try { await signInAnonymously(auth); }
    catch(err) { console.error(err); modeNote.textContent="Could not connect to Firebase. Check Anonymous Authentication and Authorized Domains."; anonymousPending=false; }
    return;
  }
  anonymousPending=false; currentUser=user; isOwner=user.uid===OWNER_UID; updateOwnerUI(); subscribe();
});

ownerLoginForm.addEventListener("submit",async e=>{
  e.preventDefault(); ownerLoginBtn.disabled=true; message(ownerMsg,"Signing in…");
  try {
    const cred=await signInWithEmailAndPassword(auth,ownerEmail.value.trim(),ownerPassword.value);
    if (cred.user.uid!==OWNER_UID) { await signOut(auth); throw new Error("This is not the configured UESI FIS owner account."); }
    ownerPassword.value=""; message(ownerMsg,"Owner sign-in successful.","ok");
  } catch(err) { console.error(err); message(ownerMsg,err.message||"Sign-in failed. Check email and password.","err"); }
  finally { ownerLoginBtn.disabled=false; }
});
ownerLogoutBtn.addEventListener("click",async()=>{
  try { await signOut(auth); message(ownerMsg,"Signed out. Audience access will continue automatically.","ok"); }
  catch(err) { message(ownerMsg,"Could not sign out. Please try again.","err"); }
});

form.addEventListener("submit",async e=>{
  e.preventDefault();
  if (!currentUser) { message(formMsg,"Please wait while the website connects to Firebase.","err"); return; }
  const type=requestType.value, month=prayerMonth.value;
  if (!type||!month) { message(formMsg,"Please select the prayer month and request type.","err"); return; }
  let record;
  if (type==="Personal") {
    record={type,month,fullName:$("fullName").value.trim(),category:$("category").value,nativeCountry:$("nativeCountry").value.trim(),currentCity:$("currentCity").value.trim(),course:$("course").value.trim(),praising:getPoints("personalPraisingList"),prayer:getPoints("personalPrayerList")};
    if (!record.fullName||!record.category||!record.nativeCountry||!record.currentCity||!record.course) { message(formMsg,"Please complete all required personal details.","err"); return; }
  } else if (type==="Region") {
    record={type,month,state:$("state").value.trim(),city:$("city").value.trim(),praising:getPoints("regionPraisingList"),prayer:getPoints("regionPrayerList"),submittedBy:$("submittedBy").value.trim()};
    if (!record.state||!record.city||!record.submittedBy) { message(formMsg,"Please complete State, City and Submitted By.","err"); return; }
  } else { message(formMsg,"Please select a request type.","err"); return; }

  if (record.praising.length > 1000 || record.prayer.length > 1000) {
    message(formMsg,"Please keep each section within 1,000 characters. Remove or shorten some points.","err"); return;
  }
  submitBtn.disabled=true; message(formMsg,"Submitting your request…");
  try {
    await addDoc(collection(db,"prayerRequests"),{...record,createdBy:currentUser.uid,createdAt:serverTimestamp()});
    viewYear.value=month.slice(0,4); viewMonth.value=month.slice(5,7);
    form.reset(); resetPointLists(); prayerMonth.value=currentMonth; requestType.dispatchEvent(new Event("change",{bubbles:true}));
    message(formMsg,"Your prayer request has been submitted and shared successfully.","ok");
  } catch(err) { console.error(err); message(formMsg,"Submission failed. Check the published Firestore Rules and try again.","err"); }
  finally { submitBtn.disabled=false; }
});
viewBtn.addEventListener("click",render);
printBtn.addEventListener("click",()=>{render();window.print();});

reportTables.addEventListener("click",async e=>{
  if (!isOwner) return;
  const del=e.target.closest(".delete-request"), edit=e.target.closest(".edit-request");
  if (del) {
    if (!confirm("Delete this prayer request permanently?")) return;
    try { await deleteDoc(doc(db,"prayerRequests",del.dataset.id)); message(ownerMsg,"Request deleted.","ok"); }
    catch(err) { console.error(err); message(ownerMsg,"Could not delete this request.","err"); }
  }
  if (edit) {
    const r=requests.find(x=>x.id===edit.dataset.id); if(!r) return;
    const fields=r.type==="Personal"?["month","fullName","category","nativeCountry","currentCity","course","praising","prayer"]:["month","state","city","praising","prayer","submittedBy"];
    const labels={month:"Month (YYYY-MM)",fullName:"Full name",category:"Category",nativeCountry:"Native country",currentCity:"Current city",course:"Course/designation",state:"State",city:"City",praising:"Praising points",prayer:"Prayer points",submittedBy:"Submitted by"};
    const changes={};
    for(const f of fields){const v=prompt(`Edit ${labels[f]}:`,r[f]||"");if(v===null)return;changes[f]=v.trim();}
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(changes.month)){alert("Enter month as YYYY-MM.");return;}
    const required=r.type==="Personal"?["fullName","category","nativeCountry","currentCity","course"]:["state","city","submittedBy"];
    if(required.some(f=>!changes[f])){alert("Required fields cannot be empty.");return;}
    try { await updateDoc(doc(db,"prayerRequests",r.id),changes); message(ownerMsg,"Request updated.","ok"); }
    catch(err) { console.error(err); message(ownerMsg,"Could not update this request.","err"); }
  }
});
initFilters(); render();
