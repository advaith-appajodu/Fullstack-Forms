// login and registration javascript

document.addEventListener('DOMContentLoaded', function() {
    var loginForm = document.getElementById('loginForm');
    var registerForm = document.getElementById('registerForm');
    var tabButtons = document.querySelectorAll('.tab-btn');
    var loginFormDiv = document.getElementById('login-form');
    var registerFormDiv = document.getElementById('register-form');
    var messageDiv = document.getElementById('auth-message');
    
    // switch tabs
    for (var i = 0; i < tabButtons.length; i++) {
        tabButtons[i].addEventListener('click', function() {
            var tab = this.getAttribute('data-tab');
            
            // remove active from all
            for (var j = 0; j < tabButtons.length; j++) {
                tabButtons[j].classList.remove('active');
            }
            this.classList.add('active');
            
            // show right form
            if (tab === 'login') {
                loginFormDiv.classList.add('active');
                registerFormDiv.classList.remove('active');
            } else {
                registerFormDiv.classList.add('active');
                loginFormDiv.classList.remove('active');
            }
            
            // clear message
            messageDiv.className = 'message';
            messageDiv.textContent = '';
        });
    }
    
    // login form
    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();
        
        var formData = {
            username: document.getElementById('login-username').value,
            password: document.getElementById('login-password').value
        };
        
        fetch('/login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(formData)
        })
        .then(function(response) {
            return response.json();
        })
        .then(function(data) {
            if (data.success) {
                window.location.href = data.redirect;
            } else {
                showMessage(data.error || 'Login failed', 'error');
            }
        })
        .catch(function(error) {
            showMessage('An error occurred. Please try again.', 'error');
        });
    });
    
    // register form
    registerForm.addEventListener('submit', function(e) {
        e.preventDefault();
        
        var formData = {
            username: document.getElementById('register-username').value,
            email: document.getElementById('register-email').value,
            password: document.getElementById('register-password').value
        };
        
        fetch('/register', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(formData)
        })
        .then(function(response) {
            return response.json();
        })
        .then(function(data) {
            if (data.success) {
                window.location.href = data.redirect;
            } else {
                showMessage(data.error || 'Registration failed', 'error');
            }
        })
        .catch(function(error) {
            showMessage('An error occurred. Please try again.', 'error');
        });
    });
    
    // show message
    function showMessage(message, type) {
        messageDiv.textContent = message;
        messageDiv.className = 'message ' + type;
    }
});
