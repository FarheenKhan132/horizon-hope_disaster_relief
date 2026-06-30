document.addEventListener("DOMContentLoaded", function() {
    const forgotPasswordForm = document.getElementById('forgotPasswordForm');
    const successMessage = document.getElementById('successMessage');

    forgotPasswordForm.addEventListener('submit', function(e) {
        e.preventDefault();
        
        // Get form data
        const email = document.getElementById('email').value;
        
        // Simple validation
        if (!email) {
            alert('Please enter your email address');
            return;
        }
        
        // Here you would typically make an AJAX call to your backend
        // For demonstration, we'll simulate a successful request
        simulatePasswordResetRequest(email);
    });

    function simulatePasswordResetRequest(email) {
        // Show loading state (you could add a spinner)
        const submitBtn = forgotPasswordForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';
        
        // Simulate network request delay
        setTimeout(function() {
            // Show success message
            successMessage.style.display = 'block';
            
            // Reset form and button
            forgotPasswordForm.reset();
            submitBtn.disabled = false;
            submitBtn.textContent = 'Send Reset Link';
            
            // Hide success message after 5 seconds
            setTimeout(function() {
                successMessage.style.display = 'none';
            }, 5000);
            
        }, 1500);
    }
});