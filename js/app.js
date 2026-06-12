import {
  db,
  auth,
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  query,
  orderBy,
  where,
  getDocs,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "./firebase.js";

window.currentUser = null;
window.molds = [];

onAuthStateChanged(auth, (user) => {
    const loginScreen = document.getElementById('loginScreen');
    const mainContent = document.getElementById('mainContent');

    if (user) {
        window.currentUser = {
            email: user.email,
            role: user.email === "quanlykhokhuon@gmail.com" ? "Admin" : "Viewer"
        };

        if (mainContent) mainContent.style.display = 'block';
        loginScreen.style.display = 'none';

        const userInfo = document.getElementById('user-info');
        if (userInfo) userInfo.innerHTML = `<b>${user.email}</b> (${window.currentUser.role})`;

        if (typeof renderSidebarMenu === "function") renderSidebarMenu();
        startRealtime();

    } else {
        if (mainContent) mainContent.style.display = 'none';
        if (loginScreen) loginScreen.style.display = 'flex';
     
    }

    if (typeof hideLoading === "function") hideLoading();
});

window.login = async () => {
    let input = document.getElementById('username').value.trim();
    let email = "";

    if (input === "admin") {
        email = "quanlykhokhuon@gmail.com";
    } else if (input === "viewer") {
        email = "nguoixem@gmail.com";
    } else {
        email = input;
    }
    const password = document.getElementById('password').value;

    if (!email || !password) {
        return alert("Vui lòng nhập đầy đủ tài khoản và mật khẩu!");
    }

    try {
        await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
        console.error(error);
        alert("❌ Sai tài khoản hoặc mật khẩu!");
    }
};

window.logout = async () => {
    if (confirm("Bạn có chắc muốn đăng xuất?")) {
        try {
            await signOut(auth);
        } catch (error) {
            console.error("Lỗi đăng xuất:", error);
        }
    }
};
// ================= GIAO DIỆN & MENU =================
let filterTimeout;
window.applyFilter = function () {
    clearTimeout(filterTimeout);
    filterTimeout = setTimeout(() => {
        if (typeof renderTable === "function") renderTable();
    }, 150);
};

window.exportToExcel = function () {
    const wb = XLSX.utils.book_new();

    function styleSheet(ws) {
        if (!ws['!ref']) return;
        const range = XLSX.utils.decode_range(ws['!ref']);
        const cols = [];
        for (let C = range.s.c; C <= range.e.c; ++C) {
            let max = 10;
            for (let R = range.s.r; R <= range.e.r; ++R) {
                const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
                if (cell && cell.v) {
                    max = Math.max(max, cell.v.toString().length);
                }
            }
            cols.push({ wch: max + 3 });
        }
        ws['!cols'] = cols;
        ws['!freeze'] = { xSplit: 0, ySplit: 1 };

        for (let R = range.s.r; R <= range.e.r; ++R) {
            for (let C = range.s.c; C <= range.e.c; ++C) {
                const ref = XLSX.utils.encode_cell({ r: R, c: C });
                if (!ws[ref]) continue;
                ws[ref].s = ws[ref].s || {};
                ws[ref].s.alignment = { horizontal: "center", vertical: "center" };
                if (R === 0) {
                    ws[ref].s.font = { bold: true, color: { rgb: "FFFFFF" } };
                    ws[ref].s.fill = { fgColor: { rgb: "0EA5E9" } };
                }
            }
        }
    }

    const ds = window.molds
        .filter(m => m.trangThai !== "Đã hủy")
        .map((m, i) => {
            const tuoiTho = Number(m.tuoiThoTK) || 0;
            const daDap = Number(m.daDap) || 0;
            const conLai = Math.max(0, tuoiTho - daDap);
            const phanTram = tuoiTho > 0 ? (100 - (daDap / tuoiTho * 100)) : 0;

            return {
                "STT": i + 1,
                "Ngày nhập": (m.ngayNhap && !isNaN(new Date(m.ngayNhap + "T00:00:00"))) ? new Date(m.ngayNhap + "T00:00:00") : null,
                "Mã khuôn": m.ma,
                "Sổ QL": m.soQL || "",
                "Tuổi thọ TK": tuoiTho,
                "Đã dập": daDap,
                "Còn lại": conLai,
                "Trạng thái": m.trangThai,
                "Vị trí": m.viTri,
                "Số lượng dao": m.soLuong || 0,
                "% Tuổi thọ": phanTram.toFixed(1) + "%",
                "Nhóm": getNhomTuoiTho({ tuoiThoTK: m.tuoiThoTK, daDap: m.daDap }) // ✅ Sửa truyền tham số
            };
        });

    const ws1 = XLSX.utils.json_to_sheet(ds);
    const range = XLSX.utils.decode_range(ws1['!ref']);

    for (let R = 1; R <= range.e.r; ++R) {
        const cellRef = XLSX.utils.encode_cell({ r: R, c: 1 });
        const cell = ws1[cellRef];
        if (cell && cell.v instanceof Date) {
            cell.t = 'd';
            cell.z = 'dd/mm/yyyy';
        }
    }

    ds.forEach((row, i) => {
        const m = window.molds[i];
        if (!m) return;
        const tuoiTho = Number(m.tuoiThoTK) || 0;
        const daDap = Number(m.daDap) || 0;
        const conLai = Math.max(0, tuoiTho - daDap);

        if (conLai <= 50000) {
            const rowIndex = i + 1;
            Object.keys(row).forEach((_, c) => {
                const ref = XLSX.utils.encode_cell({ r: rowIndex, c });
                if (!ws1[ref]) return;
                ws1[ref].s = {
                    fill: { fgColor: { rgb: "FCD34D" } },
                    alignment: { horizontal: "center" }
                };
            });
        }
    });

    styleSheet(ws1);
    XLSX.utils.book_append_sheet(wb, ws1, "DanhSachKhuon");

    const addSheetIfExist = (selector, name) => {
        const el = document.querySelector(selector);
        if (el) {
            const ws = XLSX.utils.table_to_sheet(el);
            styleSheet(ws);
            XLSX.utils.book_append_sheet(wb, ws, name);
        }
    }

    addSheetIfExist("#ls-dap table", "LichSuDap");
    addSheetIfExist("#ls-chuyen-san-xuat table", "ChuyenSanXuat");
    addSheetIfExist("#ls-chuyen-di table", "ChuyenDi");
    addSheetIfExist("#ls-huy table", "LichSuHuy");
    addSheetIfExist("#ls-nhap-lai table", "NhapLaiKho");

    XLSX.writeFile(wb, "BaoCaoKhuon_FULL.xlsx");
};

// ================= REALTIME DATA =================
function startRealtime() {
    const moldsQuery = query(collection(db, "molds"), orderBy("trangThai"));
    onSnapshot(moldsQuery, (snap) => {
        window.molds = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        requestAnimationFrame(() => {
            if (typeof renderTable === "function") renderTable();
            populateMoldsSelect();
        });
    });

    onSnapshot(query(collection(db, "history_dap"), orderBy("time", "desc")), (snap) => {
        const el = document.getElementById('tbl-ls-dap');
        if (!el) return;
        el.innerHTML = snap.docs.map(d => {
            const h = d.data();
            const time = (h.time && h.time.toDate) ? h.time.toDate().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false }) : "";
            return `<tr><td>${time}</td><td>${h.ma}</td><td>${h.dapCu}</td><td>${h.dapMoi}</td><td>${h.tong}</td><td>${h.user}</td></tr>`;
        }).join('');
    });

    onSnapshot(query(collection(db, "history_chuyen"), orderBy("time", "desc")), (snap) => {
        let sxHtml = "";
        let diHtml = "";
        snap.docs.forEach(d => {
            const h = d.data();
            const time = (h.time && h.time.toDate) ? h.time.toDate().toLocaleString() : "";
            if (h.trangThaiMoi === "Sản xuất") sxHtml += `<tr><td>${time}</td><td>${h.ma}</td><td>${h.trangThaiCu}</td><td>${h.trangThaiMoi}</td><td>Sản xuất</td><td>${h.user}</td></tr>`;
            if (h.trangThaiMoi === "Đã chuyển đi") diHtml += `<tr><td>${time}</td><td>${h.ma}</td><td>${h.noiChuyen || ""}</td><td>${h.nguoiChuyen || ""}</td><td>${h.ghiChu || ""}</td></tr>`;
        });
        const sxEl = document.getElementById('tbl-ls-chuyen-san-xuat');
        const diEl = document.getElementById('tbl-ls-chuyen-di');
        if (sxEl) sxEl.innerHTML = sxHtml;
        if (diEl) diEl.innerHTML = diHtml;
    });

    onSnapshot(query(collection(db, "history_huy"), orderBy("time", "desc")), (snap) => {
        const el = document.getElementById('tbl-ls-huy');
        if (!el) return;
        el.innerHTML = snap.docs.map(d => {
            const h = d.data();
            const time = (h.time && h.time.toDate) ? h.time.toDate().toLocaleDateString() : "";
            return `<tr><td>${h.ma}</td><td>${time}</td><td>${h.reason}</td><td>${h.user}</td><td>${h.soQL || ""}</td></tr>`;
        }).join('');
    });
    // ================= LỊCH SỬ NHẬP LẠI =================
onSnapshot(
    query(collection(db, "lichSuNhapLai"), orderBy("createdAt", "desc")),
    (snap) => {

        const el = document.getElementById("tbl-ls-nhap-lai");

        if (!el) return;

        el.innerHTML = snap.docs.map(d => {

            const h = d.data();

            let time = "";

            if (h.createdAt?.toDate) {
                time = h.createdAt
                    .toDate()
                    .toLocaleString("vi-VN");
            }

            return `
                <tr>
                    <td>${time}</td>
                    <td>${h.maKhuon || ""}</td>
                    <td>${h.viTri || ""}</td>
                    <td>${h.nguoi || ""}</td>
                    <td>${h.ghiChu || ""}</td>
                </tr>
            `;
        }).join("");
    }
);
}

// ================= RENDER & LOGIC =================
// ✅ Sửa để đồng bộ tham số bóc tách với file ui.js
window.getNhomTuoiTho = function({ tuoiThoTK, daDap }) {
    const tuoiTho = Number(tuoiThoTK) || 0;
    const dDap = Number(daDap) || 0;
    const conLai = tuoiTho - dDap;
    if (conLai <= 20000) return "Cảnh báo";
    if (conLai <= 100000) return "Trung bình";
    return "Tốt";
};
function populateMoldsSelect() {

    // khuôn đang hoạt động
const activeMolds = window.molds.filter(m =>
    !m.isChild &&
    (
        m.trangThai === "Kho dao" ||
        m.trangThai === "Sản xuất"
    )
);

    // khuôn đã chuyển đi -> để nhập lại
const movedMolds = window.molds.filter(m =>

    !m.isChild &&

    m.trangThai === "Đã chuyển đi"
);

    // option thường
    const options =
        '<option value="">-- Chọn mã khuôn --</option>' +
        activeMolds.map(m =>
            `<option value="${m.ma}">${m.ma}</option>`
        ).join('');

    // option nhập lại
    const returnOptions =
        '<option value="">-- Chọn mã khuôn --</option>' +
        movedMolds.map(m =>
            `<option value="${m.ma}">${m.ma}</option>`
        ).join('');

    const u = document.getElementById('update-ma-khuon');
    const c = document.getElementById('cancel-ma-khuon');
    const r = document.getElementById('rename-ma-khuon');
    const returnSelect = document.getElementById('return-ma-khuon');

    if (u) {
        u.innerHTML = options;
        u.value = "";
    }

    if (c) c.innerHTML = options;

    if (r) r.innerHTML = options;

    // ✅ FIX QUAN TRỌNG
    if (returnSelect) {
        returnSelect.innerHTML = returnOptions;
    }
}

// ================= CÁC HÀM XỬ LÝ DATABASE =================
window.addNewMold = async () => {
    const btn =
document.getElementById("btn-add");

btn.disabled = true;

btn.innerHTML = `
<i class="fas fa-spinner fa-spin"></i>
Đang thêm...
`;
    if (window.currentUser.role !== "Admin") return alert("❌ Chỉ Admin mới có quyền thêm!");

    const ma = document.getElementById('new-ma-khuon').value.trim().toUpperCase();
    const soQL = document.getElementById('new-so-ql').value.trim();
    const ngayNhap = document.getElementById('new-ngay-nhap').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ngayNhap)) {
    return alert("❌ Ngày nhập không hợp lệ!");
}
    const viTri = document.getElementById('new-vi-tri').value;
const tuoiThoTK =
Number(
    document.getElementById("new-tuoi-tho").value
) || 250000;

// số lượng chỉ tính khuôn con
const soLuong =
parseInt(
document.getElementById("new-so-luong").value
) || 1;

    let errors = [];
    if (!ma) errors.push("Mã khuôn");
    if (!soQL) errors.push("Sổ quản lý");
    if (!ngayNhap) errors.push("Ngày nhập");

    if (errors.length > 0) return alert("❌ Thiếu thông tin:\n- " + errors.join("\n- "));
    if (ma.includes(" ")) return alert("❌ Mã khuôn không được chứa khoảng trắng!");
    if (ma.length < 5) return alert("❌ Mã khuôn quá ngắn!");

    try {
        const q = query(collection(db, "molds"), where("ma", "==", ma));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) return alert("❌ MÃ KHUÔN ĐÃ TỒN TẠI!");
    } catch (err) {
        return alert("❌ Lỗi kiểm tra dữ liệu: " + err.message);
    }

try {

    // =========================
    // TẠO KHUÔN CHÍNH
    // =========================
    await addDoc(collection(db, "molds"), {

        ma: ma,
        soQL,
        ngayNhap,
        viTri,

        tuoiThoTK,

        // chỉ tính khuôn con
        soLuong: soLuong,

        isParent: true,
        isChild: false,

        trangThai: "Kho dao",

        daDap: 0
    });

    // =========================
    // TẠO KHUÔN CON
    // =========================
// nếu tổng số lượng > 1 mới có khuôn con
if (soLuong > 1) {

    const usedChildCodes = new Set();

    // bắt đầu từ số 2
    for (let i = 2; i <= soLuong; i++) {

            const childInput =
                document.getElementById(`child-code-${i}`);

            if (!childInput) {
                alert(`Không tìm thấy ô mã khuôn con ${i}`);
                return;
            }

            const childCode =
                childInput.value.trim().toUpperCase();

            if (!childCode) {
                alert(`Thiếu mã khuôn con ${i}`);
                return;
            }

            if (childCode === ma) {
                alert(
                    `Mã khuôn con ${childCode}
                     không được trùng mã khuôn chính`
                );
                return;
            }

            if (usedChildCodes.has(childCode)) {

                alert(`Mã khuôn con bị trùng: ${childCode}`);
                return;
            }

            usedChildCodes.add(childCode);

            await addDoc(collection(db, "molds"), {

                ma: childCode,

                soQL,
                ngayNhap,
                viTri,

                tuoiThoTK,

                parentMa: ma,

                isParent: false,
                isChild: true,

                trangThai: "Kho dao",

                daDap: 0
            });
        }
    }

toastSuccess(
    "Thêm khuôn thành công"
);

    saveLastViTri(viTri);

    document.getElementById('form-them-khuon').reset();

    document.getElementById('new-tuoi-tho').value = "250000";
} catch (error) {

    toastError(
        "Lỗi: " + error.message
    );

} finally {

    btn.disabled = false;

    btn.innerHTML = `
    <i class="fas fa-plus"></i>
    Thêm khuôn mới
    `;
}
}; 
window.toggleUpdateFields = function () {
    const tt = document.getElementById('update-trang-thai').value;
    const d = document.getElementById('dap-fields');
    const c = document.getElementById('chuyen-fields');
    if(d) d.style.display = (tt === "Kho dao") ? "block" : "none";
    if(c) c.style.display = (tt === "Đã chuyển đi") ? "block" : "none";
};

window.fillUpdateForm = function () {
    const ma = document.getElementById('update-ma-khuon').value;
    const mold = window.molds.find(m => m.ma === ma);
    
    if (!ma) {
        if(document.getElementById('update-vi-tri')) document.getElementById('update-vi-tri').value = "";
        if(document.getElementById('update-dap-cu')) document.getElementById('update-dap-cu').value = "";
        if(document.getElementById('update-so-luong')) document.getElementById('update-so-luong').value = "";
        return;
    }
 
    if (!mold) return;

    if(document.getElementById('update-trang-thai')) document.getElementById('update-trang-thai').value = mold.trangThai || "Kho dao";
    if(document.getElementById('update-vi-tri')) document.getElementById('update-vi-tri').value = mold.viTri || "Chưa xác định";
    if(document.getElementById('update-dap-cu')) document.getElementById('update-dap-cu').value = mold.daDap || 0;
    if(document.getElementById('update-so-luong')) document.getElementById('update-so-luong').value = mold.soLuong || 0;

    const btn = document.querySelector('#ql-khuon button');
    if (btn) btn.disabled = (mold.trangThai === "Đã hủy");
    toggleUpdateFields();
};

window.updateMold = async () => {
    const btn = document.getElementById('btn-update');
    if (!btn || btn.disabled) return;

    btn.disabled = true;
    btn.innerText = "Đang lưu...";

    try {
        if (window.currentUser.role !== "Admin") { alert("Cần quyền Admin!"); return; }

        const ma = document.getElementById('update-ma-khuon').value;
        const mold = window.molds.find(m => m.ma === ma);
        if (!mold) { alert("Vui lòng chọn mã khuôn"); return; }
        if (mold.isChild) {

toastError(
    "Không được cập nhật riêng khuôn con!"
);

    return;
}
        if (mold.trangThai === "Đã hủy") { toastError(
    "Khuôn đã hủy không thể cập nhật!"
); return; }

        const ttMoi = document.getElementById('update-trang-thai').value;
        let dapThem = 0;

        if (ttMoi === "Kho dao") {
            const dapThemRaw = document.getElementById('update-dap-moi').value;
            dapThem = parseInt(dapThemRaw);
            if (isNaN(dapThem) || dapThem < 0) { alert("❌ Số lần dập không hợp lệ!"); return; }
        }

        const ngayChuyen = document.getElementById('update-ngay-chuyen').value;
        const noiChuyen = document.getElementById('update-noi-chuyen').value.trim();
        const nguoiChuyen = document.getElementById('update-nguoi-chuyen').value.trim();

        if (ttMoi === "Đã chuyển đi") {
            let errors = [];
            if (!ngayChuyen) errors.push("Ngày chuyển");
            if (!noiChuyen) errors.push("Nơi chuyển đến");
            if (!nguoiChuyen) errors.push("Người chuyển");
            if (errors.length > 0) { alert("❌ Thiếu thông tin:\n- " + errors.join("\n- ")); return; }
        }

        const viTriMoi =
document.getElementById(
    'update-vi-tri'
).value;

const dataUpdate = {

    trangThai: ttMoi,

    viTri: viTriMoi,

    daDap:
        mold.daDap +
        (ttMoi === "Kho dao"
            ? dapThem
            : 0)
};

        if (ttMoi === "Đã chuyển đi") {
            dataUpdate.ngayChuyen = ngayChuyen;
            dataUpdate.noiChuyen = noiChuyen;
            dataUpdate.nguoiChuyen = nguoiChuyen;
        }

await updateDoc(doc(db, "molds", mold.id), dataUpdate);

if (mold.isParent) {

    const children = window.molds.filter(
        m => m.parentMa === mold.ma
    );

    await Promise.all(
        children.map(child => {

            const childUpdate = {
                trangThai: ttMoi,
                viTri: viTriMoi
            };

            if (ttMoi === "Kho dao") {
                childUpdate.daDap =
                    (child.daDap || 0) + dapThem;
            }

            if (ttMoi === "Đã chuyển đi") {
                childUpdate.ngayChuyen = ngayChuyen;
                childUpdate.noiChuyen = noiChuyen;
                childUpdate.nguoiChuyen = nguoiChuyen;
            }

            return updateDoc(
                doc(db, "molds", child.id),
                childUpdate
            );
        })
    );
} // <-- đóng ở đây

if (ttMoi === "Kho dao" && dapThem > 0) {
    await addDoc(collection(db, "history_dap"), {
        ma: mold.ma,
        dapCu: mold.daDap,
        dapMoi: dapThem,
        tong: mold.daDap + dapThem,
        user: currentUser.email,
        time: serverTimestamp()
    });
}

if (ttMoi !== mold.trangThai) {
    await addDoc(collection(db, "history_chuyen"), {
        ma: mold.ma,
        trangThaiCu: mold.trangThai,
        trangThaiMoi: ttMoi,
        time: serverTimestamp(),
        user: currentUser.email,
        noiChuyen: noiChuyen || "",
        nguoiChuyen: nguoiChuyen || ""
    });
}

toastSuccess("Cập nhật thành công");
        
        document.getElementById('update-ma-khuon').value = "";
        document.getElementById('update-vi-tri').value = "";
        document.getElementById('update-dap-cu').value = "";
        document.getElementById('update-so-luong').value = "";
        document.getElementById('update-dap-moi').value = "";
        fillUpdateForm();

    } catch (err) {
        console.error(err);
        alert("❌ Lỗi khi lưu: " + err.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-save"></i> Lưu cập nhật';
    }
};

window.cancelMold = async () => {
    const childCode =
document.getElementById(
"cancel-child"
)?.value;
    const ma = document.getElementById('cancel-ma-khuon').value;
    const mold = window.molds.find(m => m.ma === ma);
    const reason = document.getElementById('cancel-hinh-thai').value;

    if (!mold) return alert("Vui lòng chọn khuôn để hủy!");
    if (mold.trangThai !== "Kho dao" && mold.trangThai !== "Sản xuất") return alert("❌ Chỉ được hủy khuôn khi đang ở trạng thái 'Kho dao' hoặc 'Sản xuất'!");
   const ok =
await confirmDialog(
`Bạn chắc chắn muốn hủy khuôn ${ma}?`
);

if (!ok)
return;

if (childCode) {

    const child =
    window.molds.find(
        m => m.ma === childCode
    );

    if (!child) {
        return alert("Không tìm thấy khuôn con!");
    }

    await updateDoc(
        doc(db, "molds", child.id),
        {
            trangThai: "Đã hủy"
        }
    );

    // 🔥 giảm số lượng dao
    await updateDoc(
        doc(db, "molds", mold.id),
        {
            soLuong: Math.max(
                0,
                (mold.soLuong || 0) - 1
            )
        }
    );

    await addDoc(collection(db, "history_huy"), {

        ma: childCode,

        parentMa: ma,

        reason,

        time: serverTimestamp(),

        user: currentUser.email,

        soQL: child.soQL
    });

}
await updateDoc(
    doc(db, "molds", mold.id),
    {
        trangThai: "Đã hủy"
    }
);

if (mold.isParent) {

    const children = window.molds.filter(
        m => m.parentMa === mold.ma
    );

    await Promise.all(
        children.map(child =>
            updateDoc(
                doc(db, "molds", child.id),
                { trangThai: "Đã hủy" }
            )
        )
    );

    await Promise.all(
        children.map(child =>
            addDoc(
                collection(db, "history_huy"),
                {
                    ma: child.ma,
                    parentMa: ma,
                    reason,
                    time: serverTimestamp(),
                    user: currentUser.email,
                    soQL: child.soQL
                }
            )
        )
    );
}

// luôn ghi lịch sử khuôn chính
await addDoc(collection(db, "history_huy"), {
    ma,
    reason,
    time: serverTimestamp(),
    user: currentUser.email,
    soQL: mold.soQL
});
const filterSelectHelper = (inputId, selectId) => {
    const keyword = document.getElementById(inputId).value.toLowerCase();
    const select = document.getElementById(selectId);
    if(!select) return;
    const options = select.options;
    let found = false;

    for (let i = 0; i < options.length; i++) {
        const text = options[i].text.toLowerCase();
        if (text.includes(keyword)) {
            options[i].style.display = "";
            if (!found) { select.selectedIndex = i; found = true; }
        } else {
            options[i].style.display = "none";
        }
    }
    return found;
};
}
window.filterUpdateSelect = function () {
    if (filterSelectHelper('search-update', 'update-ma-khuon')) fillUpdateForm();
};
window.filterCancelSelect = function () { filterSelectHelper('search-cancel', 'cancel-ma-khuon'); };
window.filterRenameSelect = function () { filterSelectHelper('search-rename', 'rename-ma-khuon'); };

document.addEventListener("input", function(e) {
    if (e.target.tagName === "INPUT" && e.target.type === "text") {
        e.target.value = e.target.value.toUpperCase();
    }
});

window.renameMold = async () => {
    if (window.currentUser.role !== "Admin") return alert("❌ Chỉ Admin mới được đổi tên!");

    const maCu = document.getElementById('rename-ma-khuon').value;
    const maMoi = document.getElementById('rename-ma-moi').value.trim().toUpperCase();

    if (!maCu || !maMoi) return alert("❌ Vui lòng nhập đầy đủ!");
    if (maMoi.includes(" ")) return alert("❌ Mã mới không được chứa khoảng trắng!");
    if (maMoi.length < 5) return alert("❌ Mã mới quá ngắn!");

    const mold = window.molds.find(m => m.ma === maCu);
    if (!mold) return alert("❌ Không tìm thấy khuôn!");

    try {
        const q = query(collection(db, "molds"), where("ma", "==", maMoi));
        const snapshot = await getDocs(q);
        if (!snapshot.empty)
    return toastError(
        "Mã khuôn đã tồn tại"
    );

        await updateDoc(doc(db, "molds", mold.id), { ma: maMoi });
        if (mold.isParent) {

    const children =
    window.molds.filter(
        m => m.parentMa === maCu
    );

    for (const child of children) {

        await updateDoc(
            doc(db, "molds", child.id),
            {
                parentMa: maMoi
            }
        );
    }
}

        alert(`✅ Đổi tên thành công:\n${maCu} → ${maMoi}`);
        document.getElementById('rename-ma-moi').value = "";
    } catch (err) {
        alert("❌ Lỗi: " + err.message);
    }
};

window.saveLastViTri = function (viTri) {
    if (!viTri) return;
    localStorage.setItem("lastViTri", viTri);
    localStorage.setItem("lastViTriTime", Date.now().toString());
}

window.restoreViTri = function () {
    const saved = localStorage.getItem("lastViTri");
    const timeStr = localStorage.getItem("lastViTriTime");
    const select = document.getElementById('new-vi-tri');
    if (!select) return;

    if (!saved || !timeStr) {
        select.value = "Tủ 1 - Ô 1"; return;
    }

    const savedTime = parseInt(timeStr);
    const now = Date.now();
    const diffMinutes = (now - savedTime) / 1000 / 60;

    if (diffMinutes < 10) {
        select.value = saved;
    } else {
        select.value = "Tủ 1 - Ô 1";
        localStorage.removeItem("lastViTri");
        localStorage.removeItem("lastViTriTime");
    }
}

// ================= GÁN SỰ KIỆN KHI TRANG LOAD =================
window.addEventListener("load", () => {

    // THÊM KHUÔN
    const elViTri = document.getElementById("new-vi-tri");

    // FILTER
    const elFilterViTri = document.getElementById("filterViTri");

    // NHẬP LẠI KHO
    const returnViTri = document.getElementById("return-vi-tri");
    const qtyInput =
document.getElementById("new-so-luong");

if(qtyInput){

    qtyInput.addEventListener(
        "input",
        renderChildInputs
    );

    renderChildInputs();
}

    // UPDATE KHUÔN (nếu muốn chọn lại vị trí)
    const updateViTri = document.getElementById("update-vi-tri");

    // render option
    if (elViTri) {
        elViTri.innerHTML = window.locationsHTML;
    }

    if (elFilterViTri) {
        elFilterViTri.innerHTML =
            '<option value="">-- Vị trí --</option>' +
            window.locationsHTML;
    }

    // ✅ FIX CHÍNH
    if (returnViTri) {
        returnViTri.innerHTML = window.locationsHTML;
    }

    // optional
    if (updateViTri && updateViTri.tagName === "SELECT") {
        updateViTri.innerHTML = window.locationsHTML;
    }

    // loading
    if (typeof hideLoading === "function") {
        setTimeout(hideLoading, 900);
    }
});

window.returnToKho = async function () {

    const ma = document.getElementById("return-ma-khuon").value;
    const viTri = document.getElementById("return-vi-tri").value;
    const ngay = document.getElementById("return-ngay").value;
    const nguoi = document.getElementById("return-nguoi").value;
    const note = document.getElementById("return-note").value;

    if (!ma) {
        alert("Chọn mã khuôn");
        return;
    }

    const mold = window.molds.find(m => m.ma === ma);

    if (!mold) {
        alert("Không tìm thấy khuôn");
        return;
    }

    try {
        await updateDoc(
    doc(db, "molds", mold.id),
    {
        trangThai: "Kho dao",

        viTri: viTri || "",

        ngayNhapLai: ngay || "",

        nguoiNhapLai: nguoi || ""
    }
);
if (mold.isParent) {

    const children =
    window.molds.filter(
        m => m.parentMa === mold.ma
    );

    for (const child of children) {

        await updateDoc(
            doc(db, "molds", child.id),
            {
                trangThai: "Kho dao",

                viTri: viTri || "",

                ngayNhapLai: ngay || "",

                nguoiNhapLai: nguoi || ""
            }
        );
    }
}

        await addDoc(collection(db, "lichSuNhapLai"), {
            maKhuon: ma,
            ngayNhap: ngay,
            viTri,
            nguoi,
            ghiChu: note,
            createdAt: new Date()
        });

        toastSuccess(
    "Đã nhập lại về kho"
);

    } catch (err) {
        console.error(err);
        toastError(
    "Lỗi nhập lại kho"
);
    }
};
window.loadChildMolds = function(){

    const parentCode =
    document.getElementById(
        "cancel-ma-khuon"
    ).value;

    const select =
    document.getElementById(
        "cancel-child"
    );

    if(!select) return;

    const children =
    window.molds.filter(m=>

        m.parentMa === parentCode &&

        m.trangThai !== "Đã hủy"
    );

    select.innerHTML =
    '<option value="">-- Chọn khuôn con --</option>';

    children.forEach(c=>{

        select.innerHTML +=
        `<option value="${c.ma}">
            ${c.ma}
        </option>`;
    });
}
window.filterReturnSelect =
function () {

    filterSelectHelper(
        'search-return',
        'return-ma-khuon'
    );
};