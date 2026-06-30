document.addEventListener('DOMContentLoaded', function() {
    // Password toggle functionality
    const togglePasswordButtons = document.querySelectorAll('.toggle-password');
    const roleSelect = document.getElementById('user-type');
    const roleLogo = document.getElementById('role-logo');
    
    // Role-based logo images - verify these paths exist
    const roleImages = {
        'victim': '../static/images/victim.png',
        'volunteer': '../static/images/supporter.png',
        'donor': '../static/images/donor.avif',
        'default': '../static/images/support.jpg'
    };
    
    if (roleSelect.value) {
        roleLogo.src = roleImages[roleSelect.value] || roleImages['default'];
    }

    // Change logo based on selected role
    roleSelect.addEventListener('change', function() {
        const selectedRole = this.value;
        roleLogo.src = roleImages[selectedRole] || roleImages['default'];
        
        // Add smooth transition effect
        roleLogo.style.opacity = 0;
        setTimeout(() => {
            roleLogo.style.opacity = 1;
        }, 200);
    });
    
    // Rest of your existing code...
    togglePasswordButtons.forEach(button => {
        button.addEventListener('click', function() {
            const input = this.parentNode.querySelector('input');
            const icon = this.querySelector('.eye-icon');
            
            if (input.type === 'password') {
                input.type = 'text';
                icon.textContent = '🙈';
            } else {
                input.type = 'password';
                icon.textContent = '👁️';
            }
        });
    });

    // Form validation
    const registerForm = document.querySelector('.register-form');
    
    registerForm.addEventListener('submit', function(e) {
        
        // Get form values
        const fullName = document.getElementById('full-name').value;
        const email = document.getElementById('email').value;
        const password = document.getElementById('reg-password').value;
        const confirmPassword = document.getElementById('reg-confirm-password').value;
        const userType = document.getElementById('user-type').value;
        const address = document.getElementById('address').value;
        
        // Validation (unchanged)
        if (!fullName || !email || !password || !confirmPassword || !userType) {
            alert('Please fill in all fields');
            return;
        }
        
        if (password !== confirmPassword) {
            alert('Passwords do not match!');
            return;
        }
        
        if (password.length < 8) {
            alert('Password must be at least 8 characters');
            return;
        }
        
        // If validation passes
        console.log('Registration data:', {
            fullName,
            email,
            password,
            userType,
            address
        });
        
        alert('Registration successful!');
    });
});