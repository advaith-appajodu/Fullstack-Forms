// responses javascript

var allResponses = [];

// when page loads
document.addEventListener('DOMContentLoaded', function() {
    loadResponses();
    setupFilters();
});

// load responses
function loadResponses() {
    fetch('/api/responses/' + formId)
    .then(function(response) {
        return response.json();
    })
    .then(function(data) {
        allResponses = data;
        renderResponses(data);
    })
    .catch(function(error) {
        document.getElementById('responses-table-container').innerHTML = '<div class="error-message">Error loading responses.</div>';
    });
}

// show responses
function renderResponses(responses) {
    var container = document.getElementById('responses-table-container');
    
    if (responses.length === 0) {
        container.innerHTML = '<div class="empty-state">No responses yet.</div>';
        return;
    }
    
    // get all field labels
    var allFields = {};
    for (var i = 0; i < responses.length; i++) {
        var keys = Object.keys(responses[i].data);
        for (var j = 0; j < keys.length; j++) {
            allFields[keys[j]] = true;
        }
    }
    var fieldLabels = Object.keys(allFields);
    
    // build table
    var html = '<table class="responses-table"><thead><tr>';
    html += '<th>Date</th>';
    for (var i = 0; i < fieldLabels.length; i++) {
        html += '<th>' + escapeHtml(fieldLabels[i]) + '</th>';
    }
    html += '</tr></thead><tbody>';
    
    for (var i = 0; i < responses.length; i++) {
        html += '<tr>';
        html += '<td>' + formatDate(responses[i].submission_date) + '</td>';
        for (var j = 0; j < fieldLabels.length; j++) {
            var value = responses[i].data[fieldLabels[j]] || '';
            html += '<td>' + escapeHtml(value) + '</td>';
        }
        html += '</tr>';
    }
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

// setup filters
function setupFilters() {
    var searchInput = document.getElementById('search-input');
    var sortSelect = document.getElementById('sort-select');
    
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            filterAndSort();
        });
    }
    
    if (sortSelect) {
        sortSelect.addEventListener('change', function() {
            filterAndSort();
        });
    }
}

// filter and sort
function filterAndSort() {
    var searchTerm = document.getElementById('search-input').value.toLowerCase();
    var sortOption = document.getElementById('sort-select').value;
    
    // filter
    var filtered = [];
    for (var i = 0; i < allResponses.length; i++) {
        var searchableText = JSON.stringify(allResponses[i].data).toLowerCase();
        if (searchableText.indexOf(searchTerm) !== -1) {
            filtered.push(allResponses[i]);
        }
    }
    
    // sort
    if (sortOption === 'date-asc') {
        filtered.sort(function(a, b) {
            return new Date(a.submission_date) - new Date(b.submission_date);
        });
    } else {
        filtered.sort(function(a, b) {
            return new Date(b.submission_date) - new Date(a.submission_date);
        });
    }
    
    renderResponses(filtered);
}

// format date
function formatDate(dateString) {
    var date = new Date(dateString);
    return date.toLocaleString();
}

// escape html
function escapeHtml(text) {
    if (!text) return '';
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
