// dashboard javascript

document.addEventListener('DOMContentLoaded', function() {
    setupButtons();
});

function setupButtons() {
    // delete buttons
    var deleteButtons = document.querySelectorAll('.delete-form-btn');
    for (var i = 0; i < deleteButtons.length; i++) {
        deleteButtons[i].addEventListener('click', function() {
            var formId = this.getAttribute('data-form-id');
            var formName = this.getAttribute('data-form-name') || 'this form';
            if (confirm('Delete "' + formName + '"? This cannot be undone.')) {
                doFormAction(formId, 'delete');
            }
        });
    }
    
    // toggle buttons
    var toggleButtons = document.querySelectorAll('.toggle-status-btn');
    for (var i = 0; i < toggleButtons.length; i++) {
        toggleButtons[i].addEventListener('click', function() {
            var formId = this.getAttribute('data-form-id');
            doFormAction(formId, 'toggle', this);
        });
    }
}

// do action
function doFormAction(formId, action, buttonElement) {
    fetch('/api/form-action', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({form_id: formId, action: action})
    })
    .then(function(response) {
        return response.json();
    })
    .then(function(data) {
        if (data.success) {
            if (action === 'delete') {
                window.location.reload();
            } else if (action === 'toggle') {
                if (data.is_active) {
                    buttonElement.textContent = 'Deactivate';
                    buttonElement.className = 'btn btn-sm toggle-status-btn btn-warning';
                    buttonElement.setAttribute('data-current-status', 'active');
                } else {
                    buttonElement.textContent = 'Activate';
                    buttonElement.className = 'btn btn-sm toggle-status-btn btn-success';
                    buttonElement.setAttribute('data-current-status', 'inactive');
                }
                
                var formCard = buttonElement.parentElement;
                while (formCard && !formCard.classList.contains('form-card')) {
                    formCard = formCard.parentElement;
                }
                if (formCard) {
                    var statusBadge = formCard.querySelector('.form-status');
                    if (statusBadge) {
                        if (data.is_active) {
                            statusBadge.textContent = 'Active';
                            statusBadge.className = 'form-status active';
                        } else {
                            statusBadge.textContent = 'Inactive';
                            statusBadge.className = 'form-status inactive';
                        }
                    }
                }
            }
        } else {
            alert('Error: ' + (data.error || 'Unknown error'));
        }
    })
    .catch(function(error) {
        alert('Error. Please try again.');
    });
}
