// form submission javascript

// when page loads
document.addEventListener('DOMContentLoaded', function() {
    loadForm();
    setupFormSubmission();
});

// load form
function loadForm() {
    fetch('/api/forms/' + formId)
    .then(function(response) {
        return response.json();
    })
    .then(function(form) {
        renderForm(form);
    })
    .catch(function(error) {
        document.getElementById('form-wrapper').innerHTML = '<div class="error-message">Form not found.</div>';
    });
}

// show form on page
function renderForm(form) {
    var wrapper = document.getElementById('form-wrapper');
    
    var html = '<div class="submission-form">';
    html += '<h1>' + escapeHtml(form.name) + '</h1>';
    if (form.description) {
        html += '<p>' + escapeHtml(form.description) + '</p>';
    }
    html += '<form id="submitForm">';
    
    for (var i = 0; i < form.fields.length; i++) {
        html += createFieldHTML(form.fields[i]);
    }
    
    html += '<button type="submit" class="btn btn-primary submit-btn">Submit</button>';
    html += '</form>';
    html += '<div id="submit-message"></div>';
    html += '</div>';
    
    wrapper.innerHTML = html;
    setupRatingFields();
}

// create field html
function createFieldHTML(field) {
    var required = field.required ? '<span class="required">*</span>' : '';
    var inputHTML = '';
    
    if (field.type === 'text') {
        inputHTML = '<input type="text" name="field_' + field.id + '" id="field_' + field.id + '"' + (field.required ? ' required' : '') + '>';
    } else if (field.type === 'textarea') {
        inputHTML = '<textarea name="field_' + field.id + '" id="field_' + field.id + '"' + (field.required ? ' required' : '') + '></textarea>';
    } else if (field.type === 'radio') {
        inputHTML = '<div class="radio-group">';
        for (var i = 0; i < field.options.length; i++) {
            inputHTML += '<div class="radio-option"><input type="radio" name="field_' + field.id + '" id="field_' + field.id + '_' + i + '" value="' + escapeHtml(field.options[i]) + '"' + (field.required ? ' required' : '') + '> <label for="field_' + field.id + '_' + i + '">' + escapeHtml(field.options[i]) + '</label></div>';
        }
        inputHTML += '</div>';
    } else if (field.type === 'checkbox') {
        inputHTML = '<div class="checkbox-group">';
        for (var i = 0; i < field.options.length; i++) {
            inputHTML += '<div class="checkbox-option"><input type="checkbox" name="field_' + field.id + '" id="field_' + field.id + '_' + i + '" value="' + escapeHtml(field.options[i]) + '"> <label for="field_' + field.id + '_' + i + '">' + escapeHtml(field.options[i]) + '</label></div>';
        }
        inputHTML += '</div>';
    } else if (field.type === 'dropdown') {
        inputHTML = '<select name="field_' + field.id + '" id="field_' + field.id + '"' + (field.required ? ' required' : '') + '><option value="">Select...</option>';
        for (var i = 0; i < field.options.length; i++) {
            inputHTML += '<option value="' + escapeHtml(field.options[i]) + '">' + escapeHtml(field.options[i]) + '</option>';
        }
        inputHTML += '</select>';
    } else if (field.type === 'date') {
        inputHTML = '<input type="date" name="field_' + field.id + '" id="field_' + field.id + '"' + (field.required ? ' required' : '') + '>';
    } else if (field.type === 'rating') {
        inputHTML = '<div class="rating-group" data-field-id="' + field.id + '">';
        for (var i = 1; i <= 5; i++) {
            inputHTML += '<div class="rating-option" data-value="' + i + '">' + i + '</div>';
        }
        inputHTML += '<input type="hidden" name="field_' + field.id + '" id="field_' + field.id + '"' + (field.required ? ' required' : '') + '></div>';
    }
    
    return '<div class="form-group"><label for="field_' + field.id + '">' + escapeHtml(field.label) + ' ' + required + '</label>' + inputHTML + '</div>';
}

// setup rating fields
function setupRatingFields() {
    var groups = document.querySelectorAll('.rating-group');
    for (var i = 0; i < groups.length; i++) {
        var group = groups[i];
        var fieldId = group.getAttribute('data-field-id');
        var hiddenInput = document.getElementById('field_' + fieldId);
        var options = group.querySelectorAll('.rating-option');
        
        for (var j = 0; j < options.length; j++) {
            options[j].addEventListener('click', function() {
                for (var k = 0; k < options.length; k++) {
                    options[k].classList.remove('selected');
                }
                this.classList.add('selected');
                hiddenInput.value = this.getAttribute('data-value');
            });
        }
    }
}

// setup form submission
function setupFormSubmission() {
    document.addEventListener('submit', function(e) {
        if (e.target.id === 'submitForm') {
            e.preventDefault();
            
            var form = e.target;
            var responses = {};
            var allFields = form.querySelectorAll('input, textarea, select');
            
            for (var i = 0; i < allFields.length; i++) {
                var field = allFields[i];
                var name = field.name;
                if (!name || name.indexOf('field_') !== 0) continue;
                
                var fieldId = name.replace('field_', '');
                var fieldType = field.type || field.tagName.toLowerCase();
                
                if (fieldType === 'checkbox') {
                    if (field.checked) {
                        if (!responses[fieldId]) {
                            responses[fieldId] = [];
                        }
                        responses[fieldId].push(field.value);
                    } else {
                        if (!responses[fieldId]) {
                            responses[fieldId] = [];
                        }
                    }
                } else if (fieldType === 'radio') {
                    if (field.checked) {
                        responses[fieldId] = field.value;
                    }
                } else if (fieldType === 'select-one' || fieldType === 'select') {
                    if (field.value) {
                        responses[fieldId] = field.value;
                    }
                } else {
                    if (field.value) {
                        responses[fieldId] = field.value;
                    }
                }
            }
            
            // validate required fields
            var requiredFields = document.querySelectorAll('[required]');
            var isValid = true;
            for (var i = 0; i < requiredFields.length; i++) {
                if (!requiredFields[i].value && requiredFields[i].type !== 'hidden') {
                    isValid = false;
                    requiredFields[i].style.borderColor = '#cc0000';
                } else {
                    requiredFields[i].style.borderColor = '';
                }
            }
            
            if (!isValid) {
                showMessage('Please fill in all required fields', 'error');
                return;
            }
            
            // submit
            fetch('/api/submit', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({form_id: formId, responses: responses})
            })
            .then(function(response) {
                return response.json();
            })
            .then(function(data) {
                if (data.success) {
                    form.style.display = 'none';
                    showMessage('Thank you! Your response has been submitted.', 'success');
                } else {
                    showMessage(data.error || 'Error submitting form.', 'error');
                }
            })
            .catch(function(error) {
                showMessage('Error submitting form. Please try again.', 'error');
            });
        }
    });
}

// show message
function showMessage(message, type) {
    var messageDiv = document.getElementById('submit-message');
    messageDiv.textContent = message;
    messageDiv.className = 'message ' + (type === 'success' ? 'success-message' : 'error-message');
    messageDiv.style.display = 'block';
}

// escape html
function escapeHtml(text) {
    if (!text) return '';
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
