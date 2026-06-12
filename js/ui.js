window.formatDateVN = function(dateStr) {

    if (!dateStr) return "";

    const d = new Date(dateStr);

    if (isNaN(d.getTime())) return "";

    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();

    return `${day}/${month}/${year}`;
};
window.showSection = function(id) {
    // Ẩn tất cả section
    document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));
    
    // Hiện section được chọn
    const section = document.getElementById(id);
    if (section) section.classList.add('active');

    // Khôi phục vị trí khi vào phần thêm khuôn
    if (id === 'them-khuon') {
        setTimeout(restoreViTri, 200);
    }

    // Set active cho menu sidebar
    document.querySelectorAll('.sidebar ul li').forEach(li => li.classList.remove('active'));
    
const menuMap = {
    'ds-khuon': 0,
    'them-khuon': 1,
    'ql-khuon': 2,
    'doi-ten-khuon': 3,
    'huy-khuon': 4,
    'nhap-lai-kho': 5,

    // lịch sử
    'ls-dap': 6,
    'ls-chuyen-san-xuat': 7,
    'ls-chuyen-di': 8,
    'ls-huy': 9,
    'ls-nhap-lai': 10
};

    const index = menuMap[id];
    const menuItems = document.querySelectorAll('.sidebar ul li');
    if (menuItems[index]) {
        menuItems[index].classList.add('active');
    }

    // Đổi tiêu đề trang
    const titles = {
        'ds-khuon': 'Danh sách khuôn',
        'them-khuon': 'Thêm khuôn mới',
        'ql-khuon': 'Cập nhật thông tin & dập',
        'huy-khuon': 'Lệnh hủy khuôn',
        'doi-ten-khuon': 'Đổi tên khuôn',
'ls-nhap-lai': 'Lịch sử nhập lại kho'
    };
    document.getElementById('page-title').innerText = titles[id] || 'Quản lý khuôn';
};
function hideLoading() {
    const loading = document.getElementById('loadingScreen');
    const mainContent = document.getElementById('mainContent');
    
    if (loading) {
        loading.style.opacity = '0';
        setTimeout(() => {
            loading.style.display = 'none';
        }, 600);
    }
    
    if (mainContent) {
        mainContent.classList.add('loaded');
    }
}
function renderSidebarMenu() {
    const menu = document.getElementById("sidebar-menu");
    if(!menu) return;

    let html = `
        <li class="active" onclick="showSection('ds-khuon')">
            <i class="fas fa-list"></i> Danh sách khuôn
        </li>
    `;

    // ✅ CHỈ ADMIN MỚI THẤY
    if (currentUser.role === "Admin") {
        html += `
            <li onclick="showSection('them-khuon')">
                <i class="fas fa-plus"></i> Thêm khuôn
            </li>
            <li onclick="showSection('ql-khuon')">
                <i class="fas fa-edit"></i> Cập nhật khuôn
            </li>
             <li onclick="showSection('doi-ten-khuon')">
            <i class="fas fa-i-cursor"></i> Đổi tên khuôn
        </li>
            <li onclick="showSection('huy-khuon')">
                <i class="fas fa-trash"></i> Hủy khuôn
            </li>
            <li onclick="showSection('nhap-lai-kho')">
    <i class="fas fa-undo"></i> Nhập lại về kho
</li>
        `;
    }

    html += `
        <li style="margin-top:15px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.1); color:#64748b; font-size:0.8rem; padding-left:20px">
            LỊCH SỬ
        </li>
        <li onclick="showSection('ls-dap')"><i class="fas fa-clock"></i> Lịch sử dập</li>
        <li onclick="showSection('ls-chuyen-san-xuat')"><i class="fas fa-industry"></i> Lịch sử chuyển sang sản xuất</li>
        <li onclick="showSection('ls-chuyen-di')"><i class="fas fa-truck"></i> Lịch sử chuyển đi</li>
        <li onclick="showSection('ls-huy')"><i class="fas fa-trash-alt"></i> Lịch sử hủy</li>
        <li onclick="showSection('ls-nhap-lai')">
    <i class="fas fa-undo"></i>
    Lịch sử nhập lại
</li>
    `;

    menu.innerHTML = html;
}
window.expandedParents = {};
function renderTable() {

    const keyword = document.getElementById('searchInput')?.value.toLowerCase() || "";
    const filterTT = document.getElementById('filterTrangThai')?.value || "";
    const filterVT = document.getElementById('filterViTri')?.value || "";

    // ❗ đảm bảo molds luôn là array
    if (!Array.isArray(window.molds)) return;

const filtered = window.molds.filter(m => {

    if (!m) return false;

    const tt = (m.trangThai || "").toLowerCase();

if (tt.includes("chuyển"))
    return false;

if (
    document.getElementById('filterTrangThai')?.value !== 'Đã hủy' &&
    tt.includes("hủy")
)
    return false;

    const text =
    ((m.ma || "") + (m.soQL || "")).toLowerCase();

    return (
        text.includes(keyword) &&
        (!filterTT || m.trangThai === filterTT) &&
        (!filterVT || m.viTri === filterVT)
    );
});


    // ❗ nếu không có dữ liệu → show dòng rỗng
    // Gom nhóm cha-con
const sortedMolds = [];

filtered
.filter(m => !m.isChild)
.forEach(parent => {

    sortedMolds.push(parent);

    if(window.expandedParents[parent.ma]){

        const children =
        filtered.filter(
            c => c.parentMa === parent.ma
        );

        children.sort((a,b)=>
            a.ma.localeCompare(b.ma)
        );

        sortedMolds.push(...children);
    }
});
    if (sortedMolds.length === 0) {
        document.getElementById('tbl-danh-sach').innerHTML = `
            <tr>
                <td colspan="12" style="text-align:center; padding:20px; color:#64748b;">
                    Không có dữ liệu
                </td>
            </tr>
        `;
        updateStats();
        return;
    }

    document.getElementById('tbl-danh-sach').innerHTML =
sortedMolds.map((m, i) => {

        const tuoiTho = Number(m.tuoiThoTK) || 0;
        const daDap = Number(m.daDap) || 0;

        const conLai = Math.max(0, tuoiTho - daDap);

        // ❗ FIX NaN + chia 0
let phanTram = tuoiTho > 0 
    ? (100 - (daDap / tuoiTho * 100)) 
    : 0;

phanTram = Math.max(0, Math.min(100, phanTram)).toFixed(1);

        return `
<tr>
    <td>${i + 1}</td>

    <td>
${m.ngayNhap
    ? formatDateVN(m.ngayNhap)
    : ""}
    </td>

<td>
${
    m.isChild
    ?
    `&nbsp;&nbsp;&nbsp;&nbsp;↳ ${m.ma}`
    :
    `<b ondblclick="toggleChildren('${m.ma}')"
        style="cursor:pointer;color:#2563eb">
        ${m.ma}
     </b>`
}
</td>
            <td>${m.soQL || ""}</td>
            <td>${tuoiTho}</td>
            <td>${daDap}</td>
            <td>${conLai}</td>
            <td>${m.trangThai || ""}</td>
            <td>${m.viTri || ""}</td>
            <td>${m.soLuong || 1}</td>
            <td>${phanTram}%</td>
            <td>${window.getNhomTuoiTho({
    tuoiThoTK: tuoiTho,
    daDap
})}</td>
        </tr>`;
    }).join('');

    updateStats();
}
function updateStats() {
    // Bảo vệ hệ thống nếu mảng molds chưa được tải xong từ Firebase
    if (!Array.isArray(window.molds)) return;

    // 1. TỔNG SỐ KHUÔN = Tất cả các khuôn hoạt động (Bỏ qua khuôn đã tiêu hủy)
document.getElementById('stat-total').innerText =
window.molds.filter(m => {

    if (!m) return false;

    // chỉ tính khuôn chính
    if (m.isChild) return false;

    const tt = (m.trangThai || "").toLowerCase();

    return (
        !tt.includes("hủy") &&
        !tt.includes("chuyển")
    );

}).length;

    // 2. ĐANG SẢN XUẤT = Giữ nguyên (Chuẩn xác)
document.getElementById('stat-sx').innerText =
window.molds.filter(m =>

    m &&

    !m.isChild &&

    m.trangThai === "Sản xuất"

).length;

    // 3. ĐÃ HỦY = Giữ nguyên (Chuẩn xác)
    document.getElementById('stat-huy').innerText =
        window.molds.filter(m => m && m.trangThai === "Đã hủy").length;

    // 4. SẮP HẾT TUỔI THỌ = Kiểm tra an toàn biểu thức số, áp dụng cho khuôn đang hoạt động
document.getElementById('stat-warn').innerText =
    window.molds.filter(m => {

        if (!m) return false;

        // CHỈ TÍNH KHUÔN CHÍNH
        if (m.isChild) return false;
            if (!m || m.trangThai === "Đã hủy") return false;
            
            const tuoiTho = Number(m.tuoiThoTK) || 0;
            const daDap = Number(m.daDap) || 0;
            const conLai = tuoiTho - daDap;
            
            // Cảnh báo nếu số lần dập còn lại nhỏ hơn hoặc bằng 50.000 strokes
            return conLai <= 50000;
        }).length;
}
function renderChildInputs() {

    const qty =
    parseInt(
        document.getElementById("new-so-luong").value
    ) || 1;

    const container =
    document.getElementById("child-molds-container");

    if(!container) return;

    container.innerHTML = "";

    // chỉ hiện khi >1
    if(qty <= 1){

        container.style.display = "none";

        return;
    }

    container.style.display = "grid";

    // BẮT ĐẦU TỪ 2
    for(let i = 2; i <= qty; i++) {

        container.innerHTML += `

        <div class="form-group">

            <label>
                Mã khuôn con ${i}
            </label>

            <input
                type="text"
                id="child-code-${i}"
                placeholder="Nhập mã khuôn con ${i}"
                oninput="this.value = this.value.toUpperCase()"
            >

        </div>
        `;
    }
}
window.toggleChildren = function(parentMa){

    // nếu chưa có -> true
    if(!window.expandedParents[parentMa]){

        window.expandedParents[parentMa] = true;

    } else {

        // đang mở -> đóng
        window.expandedParents[parentMa] = false;
    }

    renderTable();
};
window.quickFilter = function(type){

    document.getElementById("searchInput").value = "";

    const status =
    document.getElementById("filterTrangThai");

    if(type === "all"){

        if(status) status.value = "";

        renderTable();

        return;
    }

    if(type === "warning"){

        renderWarningTable();

        return;
    }

    if(type === "Đã hủy"){

        renderCancelledTable();

        return;
    }

    if(status)
        status.value = type;

    renderTable();
};
window.renderWarningTable = function(){

    const filtered =
    window.molds.filter(m => {

        if(!m) return false;

        // bỏ khuôn con
        if(m.isChild) return false;

        // bỏ hủy
        if(m.trangThai === "Đã hủy")
            return false;

        const tuoiTho =
        Number(m.tuoiThoTK) || 0;

        const daDap =
        Number(m.daDap) || 0;

        const conLai =
        tuoiTho - daDap;

        return conLai <= 50000;
    });

    renderCustomTable(filtered);
};
window.renderCustomTable = function(data){

    const tbody =
    document.getElementById(
        "tbl-danh-sach"
    );

    if(!tbody) return;

    tbody.innerHTML = data.map((m,i)=>{

        const tuoiTho =
        Number(m.tuoiThoTK) || 0;

        const daDap =
        Number(m.daDap) || 0;

        const conLai =
        tuoiTho - daDap;

        return `
        <tr>
            <td>${i+1}</td>
            <td>${formatDateVN(m.ngayNhap)}</td>
            <td>${m.ma}</td>
            <td>${m.soQL || ""}</td>
            <td>${tuoiTho}</td>
            <td>${daDap}</td>
            <td>${conLai}</td>
            <td>${m.trangThai}</td>
            <td>${m.viTri || ""}</td>
            <td>${m.soLuong || 1}</td>
            <td>
                ${
                    tuoiTho > 0
                    ?
                    (
                        100 -
                        daDap / tuoiTho * 100
                    ).toFixed(1)
                    :
                    0
                }%
            </td>
            <td>
                ${
                    getNhomTuoiTho({
                        tuoiThoTK: tuoiTho,
                        daDap
                    })
                }
            </td>
        </tr>
        `;
    }).join("");
};
window.renderCancelledTable = function(){

    const filtered =
    window.molds.filter(m => {

        if(!m) return false;

        return m.trangThai === "Đã hủy";
    });

    renderCustomTable(filtered);
};