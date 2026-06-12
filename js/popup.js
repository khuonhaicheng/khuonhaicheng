window.toastSuccess = function(msg){

    Swal.fire({
        toast:true,
        position:'top-end',

        icon:'success',

        title:msg,

        showConfirmButton:false,

        timer:2500,

        timerProgressBar:true
    });
};

window.toastError = function(msg){

    Swal.fire({
        toast:true,
        position:'top-end',

        icon:'error',

        title:msg,

        showConfirmButton:false,

        timer:3000
    });
};

window.toastInfo = function(msg){

    Swal.fire({
        toast:true,
        position:'top-end',

        icon:'info',

        title:msg,

        showConfirmButton:false,

        timer:2500
    });
};

window.confirmDialog = async function(text){

    const result = await Swal.fire({

        title:'Xác nhận',

        text:text,

        icon:'warning',

        showCancelButton:true,

        confirmButtonText:'Đồng ý',

        cancelButtonText:'Hủy',

        reverseButtons:true
    });

    return result.isConfirmed;
};