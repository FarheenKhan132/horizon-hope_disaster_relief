document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.querySelector('.login-form');
    const roleSelect = document.getElementById('user-type');
    const roleLogo = document.getElementById('role-logo');
    const passwordInput = document.getElementById('password');
    const togglePassword = document.querySelector('.toggle-password');

    // Only proceed if we're on the login page
    if (!loginForm || !roleSelect || !roleLogo || !passwordInput || !togglePassword) {
        return;
    }

    // Role-based logo images - update these paths to your actual image files
    const roleImages = {
        'victim': '../static/images/victim.png',
        'volunteer': '../static/images/supporter.png',
        'donor': '../static/images/donor.avif',
        'admin': '../static/images/organa.png',
        'default': '../static/images/support.jpg'
    };
    
    // Change logo immediately when page loads if a role is already selected
    const currentRole = roleSelect.value;
    roleLogo.src = roleImages[currentRole] || roleImages['default'];
    
    // Change logo based on selected role
    roleSelect.addEventListener('change', function () {
        const selectedRole = this.value;
        roleLogo.style.opacity = 0;
        setTimeout(() => {
            roleLogo.src = roleImages[selectedRole] || roleImages['default'];
            roleLogo.style.opacity = 1;
        }, 200);
    });

    // Toggle password visibility
    togglePassword.addEventListener('click', function () {
        const isHidden = passwordInput.type === 'password';
        passwordInput.type = isHidden ? 'text' : 'password';
        this.textContent = isHidden ? '🙈' : '👁️';  // Toggle emoji
    });

    // Form validation
    loginForm.addEventListener('submit', function (e) {
        const email = document.getElementById('email').value;
        const password = passwordInput.value;
        const userType = roleSelect.value;
        
        // Validation
        if (!email || !password || !userType) {
            e.preventDefault();
            alert('Please fill in all fields');
            return;
        }
    });
});
