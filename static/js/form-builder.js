// form builder javascript

var fields = [];
var fieldIdCounter = 0;
var isPreviewMode = false;
var currentFormId = null;

// when page loads
document.addEventListener('DOMContentLoaded', function() {
    if (formId) {
        currentFormId = formId;
        loadFormData(formId);
    }
    
    // setup buttons for adding fields
    var buttons = document.querySelectorAll('.field-type-btn');
    for (var i = 0; i < buttons.length; i++) {
        buttons[i].addEventListener('click', function() {
            var fieldType = this.getAttribute('data-type');
            addField(fieldType);
        });
    }
    
    // save button
    document.getElementById('save-form').addEventListener('click', saveForm);
    
    // preview button
    document.getElementById('preview-toggle').addEventListener('click', togglePreview);
});

// add a new field
function addField(type) {
    var field = {
        id: fieldIdCounter,
        type: type,
        label: getDefaultLabel(type),
        required: false,
        options: null
    };
    
    if (type === 'radio' || type === 'checkbox' || type === 'dropdown') {
        field.options = ['Option 1', 'Option 2'];
    }
    
    fieldIdCounter++;
    fields.push(field);
    renderFields();
    updatePreview();
}

// get default label
function getDefaultLabel(type) {
    if (type === 'text') return 'Text';
    if (type === 'textarea') return 'Textarea';
    if (type === 'radio') return 'Radio';
    if (type === 'checkbox') return 'Checkbox';
    if (type === 'dropdown') return 'Dropdown';
    if (type === 'date') return 'Date';
    if (type === 'rating') return 'Rating';
    return 'Field';
}

// show all fields
function renderFields() {
    var container = document.getElementById('fields-container');
    
    if (fields.length === 0) {
        container.innerHTML = '<p class="empty-message">Add fields using the buttons on the left</p>';
        return;
    }
    
    var html = '';
    for (var i = 0; i < fields.length; i++) {
        html += createFieldHTML(fields[i], i);
    }
    container.innerHTML = html;
    
    // add event listeners
    for (var i = 0; i < fields.length; i++) {
        attachFieldListeners(fields[i].id, i);
    }
}

// create html for one field
function createFieldHTML(field, index) {
    var html = '<div class="field-item" data-field-id="' + field.id + '">';
    html += '<div class="field-header">';
    html += '<input type="text" class="field-label-input" value="' + escapeHtml(field.label) + '" data-field-id="' + field.id + '" placeholder="Field label">';
    html += '<div class="field-actions">';
    html += '<button type="button" class="toggle-required" data-field-id="' + field.id + '">';
    html += field.required ? 'Required' : 'Optional';
    html += '</button>';
    html += '<button type="button" class="delete-field" data-field-id="' + field.id + '">Delete</button>';
    html += '</div></div>';
    html += getFieldPreviewHTML(field);
    
    if (field.options) {
        html += createOptionsHTML(field.id, field.options);
    }
    
    html += '</div>';
    return html;
}

// preview html for field
function getFieldPreviewHTML(field) {
    var html = '<div class="field-preview">';
    
    if (field.type === 'text') {
        html += '<input type="text" disabled>';
    } else if (field.type === 'textarea') {
        html += '<textarea disabled></textarea>';
    } else if (field.type === 'radio') {
        html += '<div class="radio-group">';
        for (var i = 0; i < field.options.length; i++) {
            html += '<div class="radio-option"><input type="radio" disabled> <span>' + escapeHtml(field.options[i]) + '</span></div>';
        }
        html += '</div>';
    } else if (field.type === 'checkbox') {
        html += '<div class="checkbox-group">';
        for (var i = 0; i < field.options.length; i++) {
            html += '<div class="checkbox-option"><input type="checkbox" disabled> <span>' + escapeHtml(field.options[i]) + '</span></div>';
        }
        html += '</div>';
    } else if (field.type === 'dropdown') {
        html += '<select disabled>';
        for (var i = 0; i < field.options.length; i++) {
            html += '<option>' + escapeHtml(field.options[i]) + '</option>';
        }
        html += '</select>';
    } else if (field.type === 'date') {
        html += '<input type="date" disabled>';
    } else if (field.type === 'rating') {
        html += '<div class="rating-group">';
        for (var i = 1; i <= 5; i++) {
            html += '<div class="rating-option">' + i + '</div>';
        }
        html += '</div>';
    }
    
    html += '</div>';
    return html;
}

// create options html
function createOptionsHTML(fieldId, options) {
    var html = '<div class="field-options"><label>Options:</label>';
    
    for (var i = 0; i < options.length; i++) {
        html += '<div class="option-item">';
        html += '<input type="text" value="' + escapeHtml(options[i]) + '" data-field-id="' + fieldId + '" data-option-index="' + i + '">';
        html += '<button type="button" class="remove-option" data-field-id="' + fieldId + '" data-option-index="' + i + '">×</button>';
        html += '</div>';
    }
    
    html += '<button type="button" class="add-option" data-field-id="' + fieldId + '">+ Add Option</button>';
    html += '</div>';
    return html;
}

// add event listeners to field
function attachFieldListeners(fieldId, index) {
    var field = null;
    for (var i = 0; i < fields.length; i++) {
        if (fields[i].id === fieldId) {
            field = fields[i];
            break;
        }
    }
    if (!field) return;
    
    // label editing
    var labelInput = document.querySelector('.field-label-input[data-field-id="' + fieldId + '"]');
    if (labelInput) {
        labelInput.addEventListener('input', function() {
            field.label = this.value;
            updatePreview();
        });
    }
    
    // required toggle
    var requiredBtn = document.querySelector('.toggle-required[data-field-id="' + fieldId + '"]');
    if (requiredBtn) {
        requiredBtn.addEventListener('click', function() {
            field.required = !field.required;
            this.textContent = field.required ? 'Required' : 'Optional';
        });
    }
    
    // delete field
    var deleteBtn = document.querySelector('.delete-field[data-field-id="' + fieldId + '"]');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', function() {
            var newFields = [];
            for (var i = 0; i < fields.length; i++) {
                if (fields[i].id !== fieldId) {
                    newFields.push(fields[i]);
                }
            }
            fields = newFields;
            renderFields();
            updatePreview();
        });
    }
    
    // options management
    if (field.options) {
        var addOptionBtn = document.querySelector('.add-option[data-field-id="' + fieldId + '"]');
        if (addOptionBtn) {
            addOptionBtn.addEventListener('click', function() {
                field.options.push('Option ' + (field.options.length + 1));
                renderFields();
                updatePreview();
            });
        }
        
        var removeBtns = document.querySelectorAll('.remove-option[data-field-id="' + fieldId + '"]');
        for (var i = 0; i < removeBtns.length; i++) {
            removeBtns[i].addEventListener('click', function() {
                var idx = parseInt(this.getAttribute('data-option-index'));
                if (field.options.length > 1) {
                    field.options.splice(idx, 1);
                    renderFields();
                    updatePreview();
                }
            });
        }
        
        var optionInputs = document.querySelectorAll('.field-options input[data-field-id="' + fieldId + '"]');
        for (var i = 0; i < optionInputs.length; i++) {
            optionInputs[i].addEventListener('input', function() {
                var idx = parseInt(this.getAttribute('data-option-index'));
                field.options[idx] = this.value;
                updatePreview();
            });
        }
    }
}

// update preview
function updatePreview() {
    var previewContainer = document.getElementById('preview-container');
    if (!previewContainer) return;
    
    if (fields.length === 0) {
        previewContainer.innerHTML = '<p>No fields to preview</p>';
        return;
    }
    
    var html = '';
    for (var i = 0; i < fields.length; i++) {
        html += createSubmissionFieldHTML(fields[i]);
    }
    previewContainer.innerHTML = html;
}

// create submission field html
function createSubmissionFieldHTML(field) {
    var required = field.required ? '<span class="required">*</span>' : '';
    var inputHTML = '';
    
    if (field.type === 'text') {
        inputHTML = '<input type="text" name="field_' + field.id + '"' + (field.required ? ' required' : '') + '>';
    } else if (field.type === 'textarea') {
        inputHTML = '<textarea name="field_' + field.id + '"' + (field.required ? ' required' : '') + '></textarea>';
    } else if (field.type === 'radio') {
        inputHTML = '<div class="radio-group">';
        for (var i = 0; i < field.options.length; i++) {
            inputHTML += '<div class="radio-option"><input type="radio" name="field_' + field.id + '" value="' + escapeHtml(field.options[i]) + '"' + (field.required ? ' required' : '') + '> <span>' + escapeHtml(field.options[i]) + '</span></div>';
        }
        inputHTML += '</div>';
    } else if (field.type === 'checkbox') {
        inputHTML = '<div class="checkbox-group">';
        for (var i = 0; i < field.options.length; i++) {
            inputHTML += '<div class="checkbox-option"><input type="checkbox" name="field_' + field.id + '" value="' + escapeHtml(field.options[i]) + '"> <span>' + escapeHtml(field.options[i]) + '</span></div>';
        }
        inputHTML += '</div>';
    } else if (field.type === 'dropdown') {
        inputHTML = '<select name="field_' + field.id + '"' + (field.required ? ' required' : '') + '><option value="">Select...</option>';
        for (var i = 0; i < field.options.length; i++) {
            inputHTML += '<option value="' + escapeHtml(field.options[i]) + '">' + escapeHtml(field.options[i]) + '</option>';
        }
        inputHTML += '</select>';
    } else if (field.type === 'date') {
        inputHTML = '<input type="date" name="field_' + field.id + '"' + (field.required ? ' required' : '') + '>';
    } else if (field.type === 'rating') {
        inputHTML = '<div class="rating-group" data-field-id="' + field.id + '">';
        for (var i = 1; i <= 5; i++) {
            inputHTML += '<div class="rating-option" data-value="' + i + '">' + i + '</div>';
        }
        inputHTML += '<input type="hidden" name="field_' + field.id + '" id="field_' + field.id + '"' + (field.required ? ' required' : '') + '></div>';
    }
    
    return '<div class="form-group"><label>' + escapeHtml(field.label) + ' ' + required + '</label>' + inputHTML + '</div>';
}

// toggle preview
function togglePreview() {
    isPreviewMode = !isPreviewMode;
    var previewPanel = document.getElementById('preview-panel');
    
    if (isPreviewMode) {
        previewPanel.classList.remove('hidden');
        updatePreview();
    } else {
        previewPanel.classList.add('hidden');
    }
}

// save form
function saveForm() {
    var formName = document.getElementById('form-name').value || 'Untitled Form';
    var formDescription = document.getElementById('form-description').value || '';
    
    if (fields.length === 0) {
        alert('Please add at least one field');
        return;
    }
    
    var formData = {
        form_id: currentFormId,
        name: formName,
        description: formDescription,
        fields: []
    };
    
    for (var i = 0; i < fields.length; i++) {
        formData.fields.push({
            type: fields[i].type,
            label: fields[i].label,
            required: fields[i].required,
            options: fields[i].options || null
        });
    }
    
    fetch('/api/save-form', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(formData)
    })
    .then(function(response) {
        return response.json();
    })
    .then(function(data) {
        if (data.success) {
            if (data.form_id && !currentFormId) {
                currentFormId = data.form_id;
            }
            if (data.redirect) {
                window.location.href = data.redirect;
            } else {
                alert('Form saved!');
            }
        } else {
            alert('Error: ' + (data.error || 'Unknown error'));
        }
    })
    .catch(function(error) {
        alert('Error saving form');
    });
}

// load form data
function loadFormData(formId) {
    fetch('/api/forms/' + formId)
    .then(function(response) {
        return response.json();
    })
    .then(function(formData) {
        document.getElementById('form-name').value = formData.name || '';
        document.getElementById('form-description').value = formData.description || '';
        
        fields = [];
        if (formData.fields && formData.fields.length > 0) {
            for (var i = 0; i < formData.fields.length; i++) {
                fields.push({
                    id: fieldIdCounter,
                    type: formData.fields[i].type,
                    label: formData.fields[i].label,
                    required: formData.fields[i].required,
                    options: formData.fields[i].options || null
                });
                fieldIdCounter++;
            }
        }
        
        renderFields();
        updatePreview();
    })
    .catch(function(error) {
        alert('Error loading form');
    });
}

// escape html
function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
