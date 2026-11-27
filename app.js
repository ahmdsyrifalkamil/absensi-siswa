import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, deleteDoc, query, where, orderBy } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig, SCHOOL_NAME } from "./firebase-config.js";

const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getFirestore(app);
const $=id=>document.getElementById(id);
let currentUser=null, role="teacher", students=[], attendance=[], reportData=[], chart=null, scanner=null;
const today=()=>new Date().toLocaleDateString("en-CA");
const monthKey=d=>d.slice(0,7);
const safeId=s=>String(s).replace(/[\/#?[\]]/g,"_");
function toast(msg){$("toast").textContent=msg;$("toast").style.display="block";setTimeout(()=>$("toast").style.display="none",2600)}
function errMsg(e){console.error(e);toast(e.message||"Terjadi kesalahan")}
function requireAdmin(){if(role!=="admin"){toast("Fitur khusus admin");return false}return true}

$("schoolName").textContent=SCHOOL_NAME;
$("todayLabel").textContent=new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
$("attendanceDate").value=today();$("reportDate").value=today();

onAuthStateChanged(auth,async user=>{
  if(!user){currentUser=null;$("loginView").classList.remove("hidden");$("appView").classList.add("hidden");return}
  try{
    const snap=await getDoc(doc(db,"users",user.uid));
    if(!snap.exists()) {await signOut(auth);$("loginError").textContent="Akun belum diberi peran oleh admin.";return}
    currentUser={...snap.data(),uid:user.uid,email:user.email};role=currentUser.role||"teacher";
    $("userLabel").textContent=`${currentUser.name||user.email} (${role==="admin"?"Admin":"Guru"})`;
    document.querySelectorAll(".admin-only").forEach(el=>el.classList.toggle("show",role==="admin"));
    $("loginView").classList.add("hidden");$("appView").classList.remove("hidden");
    await refreshAll();
  }catch(e){errMsg(e)}
});
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("loginError").textContent="";try{await signInWithEmailAndPassword(auth,$("email").value,$("password").value)}catch(e){$("loginError").textContent="Email atau password salah / gagal masuk."}});
$("logoutBtn").onclick=()=>signOut(auth);
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>showPage(b.dataset.page));
function showPage(name){document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));$(name+"Page").classList.remove("hidden");document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.page===name));if(name==="reports")loadReport();if(name==="users"&&role==="admin")loadUsers()}
async function refreshAll(){await loadStudents();await loadAttendance();renderDashboard();renderStudents();renderAttendance()}
async function loadStudents(){const s=await getDocs(collection(db,"students"));students=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.name||"").localeCompare(b.name||""))}
async function loadAttendance(){const d=$("attendanceDate").value||today();const s=await getDocs(query(collection(db,"attendance"),where("date","==",d)));attendance=s.docs.map(x=>({id:x.id,...x.data()}))}
function renderDashboard(){
 const count=status=>attendance.filter(a=>a.status===status).length;
 $("dashHadir").textContent=count("Hadir");$("dashIzin").textContent=count("Izin");$("dashSakit").textContent=count("Sakit");$("dashAlfa").textContent=count("Alfa");
 drawChart();
}
async function drawChart(){
 const m=monthKey(today()),snap=await getDocs(query(collection(db,"attendance"),where("month","==",m)));
 const rows=snap.docs.map(d=>d.data()),counts={Hadir:0,Izin:0,Sakit:0,Alfa:0};
 rows.forEach(r=>counts[r.status]=(counts[r.status]||0)+1);
 if(chart)chart.destroy();
 chart=new Chart($("attendanceChart"),{type:"bar",data:{labels:Object.keys(counts),datasets:[{label:"Jumlah catatan",data:Object.values(counts),backgroundColor:["#269b68","#e3b341","#3b91d4","#d95b5b"]}]},options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{precision:0}}}}});
}
function renderStudents(){
 const term=$("studentSearch").value.toLowerCase();
 $("studentRows").innerHTML=students.filter(s=>[s.nis,s.name,s.className].join(" ").toLowerCase().includes(term)).map(s=>`<tr><td>${escapeHtml(s.nis)}</td><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.className)}</td><td><button class="secondary" data-qr="${s.id}">Lihat QR</button></td><td><button class="secondary" data-edit="${s.id}">Edit</button><button class="danger" data-delete="${s.id}">Hapus</button></td></tr>`).join("");
 document.querySelectorAll("[data-qr]").forEach(b=>b.onclick=()=>showQr(b.dataset.qr));
 document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editStudent(b.dataset.edit));
 document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>removeStudent(b.dataset.delete));
}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("studentForm").onsubmit=async e=>{
 e.preventDefault();try{
 const id=$("studentId").value||safeId($("nis").value.trim());
 const data={nis:$("nis").value.trim(),name:$("studentName").value.trim(),className:$("className").value.trim(),updatedAt:new Date().toISOString()};
 if(!data.nis||!data.name||!data.className)throw Error("Lengkapi semua data");
 await setDoc(doc(db,"students",id),data,{merge:true});$("studentForm").reset();$("studentId").value="";
 await loadStudents();renderStudents();renderAttendance();toast("Data siswa tersimpan");
 }catch(e){errMsg(e)}
};
function editStudent(id){const s=students.find(x=>x.id===id);if(!s)return;$("studentId").value=s.id;$("nis").value=s.nis;$("studentName").value=s.name;$("className").value=s.className;showPage("students")}
$("cancelStudent").onclick=()=>{$("studentForm").reset();$("studentId").value=""};
async function removeStudent(id){if(!requireAdmin())return;if(!confirm("Hapus data siswa? Riwayat absensi tidak ikut dihapus."))return;try{await deleteDoc(doc(db,"students",id));await loadStudents();renderStudents();renderAttendance();toast("Siswa dihapus")}catch(e){errMsg(e)}}
$("studentSearch").oninput=renderStudents;
$("attendanceDate").onchange=async()=>{await loadAttendance();renderAttendance();renderDashboard()};
$("attendanceSearch").oninput=renderAttendance;
function renderAttendance(){
 const term=$("attendanceSearch").value.toLowerCase();
 const saved=new Map(attendance.map(a=>[a.studentId,a.status]));
 $("attendanceRows").innerHTML=students.filter(s=>[s.name,s.nis,s.className].join(" ").toLowerCase().includes(term)).map(s=>`<tr><td>${escapeHtml(s.nis)}</td><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.className)}</td><td><select class="status-select" id="status-${s.id}"><option ${saved.get(s.id)==="Hadir"?"selected":""}>Hadir</option><option ${saved.get(s.id)==="Izin"?"selected":""}>Izin</option><option ${saved.get(s.id)==="Sakit"?"selected":""}>Sakit</option><option ${saved.get(s.id)==="Alfa"?"selected":""}>Alfa</option></select></td><td><button class="primary" data-save="${s.id}">Simpan</button></td></tr>`).join("");
 document.querySelectorAll("[data-save]").forEach(b=>b.onclick=()=>saveAttendance(b.dataset.save));
}
async function saveAttendance(studentId,statusOverride){
 const s=students.find(x=>x.id===studentId);if(!s)return;
 const date=$("attendanceDate").value||today(),status=statusOverride||$("status-"+studentId)?.value||"Hadir";
 try{const id=`${date}_${studentId}`;const data={studentId,nis:s.nis,name:s.name,className:s.className,status,date,month:monthKey(date),markedBy:currentUser.uid,updatedAt:new Date().toISOString()};
 await setDoc(doc(db,"attendance",id),data,{merge:true});await loadAttendance();renderAttendance();renderDashboard();toast(`${s.name}: ${status}`)}catch(e){errMsg(e)}
}
$("markAllPresent").onclick=async()=>{if(!confirm("Tandai semua siswa sebagai Hadir?"))return;for(const s of students)await saveAttendance(s.id,"Hadir")};
function showQr(id){const s=students.find(x=>x.id===id);if(!s)return;$("qrStudentName").textContent=`${s.name} • ${s.nis} • ${s.className}`;$("qrImage").innerHTML="";new QRCode($("qrImage"),{text:s.id,width:210,height:210});$("qrModal").classList.remove("hidden")}
$("closeQr").onclick=()=>$("qrModal").classList.add("hidden");
$("printQr").onclick=()=>window.print();
$("openScanner").onclick=async()=>{
 $("scannerWrap").classList.remove("hidden");$("scanMessage").textContent="Arahkan kamera ke QR siswa.";
 try{scanner=new Html5Qrcode("qr-reader");await scanner.start({facingMode:"environment"},{fps:10,qrbox:{width:230,height:230}},async decoded=>{
 const s=students.find(x=>x.id===decoded);if(!s){$("scanMessage").textContent="QR tidak terdaftar.";return}
 await saveAttendance(s.id,"Hadir");$("scanMessage").textContent=`Berhasil: ${s.name} hadir.`;
 });}catch(e){$("scanMessage").textContent="Kamera gagal dibuka. Izinkan akses kamera dan gunakan HTTPS."}
};
$("stopScanner").onclick=stopScanner;
async function stopScanner(){if(scanner){try{await scanner.stop();scanner.clear()}catch{}scanner=null}$("scannerWrap").classList.add("hidden")}
$("reportType").onchange=()=>{$("reportDate").type=$("reportType").value==="monthly"?"month":"date";$("reportDate").value=$("reportType").value==="monthly"?monthKey(today()):today()};
$("loadReport").onclick=loadReport;
async function loadReport(){
 try{
 const type=$("reportType").value,val=$("reportDate").value||today();
 const q=type==="monthly"?query(collection(db,"attendance"),where("month","==",val)):query(collection(db,"attendance"),where("date","==",val));
 const snap=await getDocs(q);reportData=snap.docs.map(d=>d.data()).sort((a,b)=>(a.date||"").localeCompare(b.date||"")||(a.name||"").localeCompare(b.name||""));
 const counts={Hadir:0,Izin:0,Sakit:0,Alfa:0};reportData.forEach(r=>counts[r.status]=(counts[r.status]||0)+1);
 $("reportSummary").textContent=`Total ${reportData.length} catatan • Hadir ${counts.Hadir} • Izin ${counts.Izin} • Sakit ${counts.Sakit} • Alfa ${counts.Alfa}`;
 $("reportRows").innerHTML=reportData.map(r=>`<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.nis)}</td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.className)}</td><td>${escapeHtml(r.status)}</td></tr>`).join("");
 }catch(e){errMsg(e)}
}
$("excelBtn").onclick=()=>{if(!reportData.length){toast("Tidak ada data laporan");return}const ws=XLSX.utils.json_to_sheet(reportData.map(r=>({Tanggal:r.date,NIS:r.nis,Nama:r.name,Kelas:r.className,Status:r.status})));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Absensi");XLSX.writeFile(wb,"laporan-absensi.xlsx")};
$("pdfBtn").onclick=()=>{if(!reportData.length){toast("Tidak ada data laporan");return}const {jsPDF}=window.jspdf;const pdf=new jsPDF();pdf.text(`Laporan Absensi - ${SCHOOL_NAME}`,14,15);pdf.autoTable({startY:23,head:[["Tanggal","NIS","Nama","Kelas","Status"]],body:reportData.map(r=>[r.date,r.nis,r.name,r.className,r.status])});pdf.save("laporan-absensi.pdf")};
async function loadUsers(){try{const snap=await getDocs(collection(db,"users"));$("userRows").innerHTML=snap.docs.map(d=>{const u=d.data();return `<tr><td>${escapeHtml(u.name)}</td><td>${escapeHtml(u.email||"-")}</td><td>${escapeHtml(u.role)}</td></tr>`}).join("")}catch(e){errMsg(e)}}
$("roleForm").onsubmit=async e=>{e.preventDefault();if(!requireAdmin())return;try{const uid=$("roleUid").value.trim(),name=$("roleName").value.trim(),r=$("roleValue").value;await setDoc(doc(db,"users",uid),{name,role:r,updatedAt:new Date().toISOString()},{merge:true});$("roleForm").reset();await loadUsers();toast("Peran pengguna diperbarui")}catch(e){errMsg(e)}};
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));