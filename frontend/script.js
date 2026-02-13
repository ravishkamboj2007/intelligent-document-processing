// ===== DOM Elements =====
const uploadZone = document.getElementById('uploadZone');
const fileInput = document.getElementById('fileInput');
const browseBtn = document.getElementById('browseBtn');
const filePreview = document.getElementById('filePreview');
const fileName = document.getElementById('fileName');
const fileSize = document.getElementById('fileSize');
const removeFile = document.getElementById('removeFile');
const processBtn = document.getElementById('processBtn');
const processingState = document.getElementById('processingState');
const emptyState = document.getElementById('emptyState');
const outputContent = document.getElementById('outputContent');
const outputActions = document.getElementById('outputActions');
const jsonViewer = document.getElementById('jsonViewer');
const rawText = document.getElementById('rawText');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const exportExcelBtn = document.getElementById('exportExcelBtn');
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toastMessage');
const tabBtns = document.querySelectorAll('.tab-btn');

// Invoice view elements
const invoiceView = document.getElementById('invoiceView');
const vendorName = document.getElementById('vendorName');
const vendorAddress = document.getElementById('vendorAddress');
const vendorEmail = document.getElementById('vendorEmail');
const vendorPhone = document.getElementById('vendorPhone');
const invoiceNumber = document.getElementById('invoiceNumber');
const invoiceDate = document.getElementById('invoiceDate');
const dueDate = document.getElementById('dueDate');
const customerName = document.getElementById('customerName');
const customerAddress = document.getElementById('customerAddress');
const lineItemsBody = document.getElementById('lineItemsBody');
const subtotal = document.getElementById('subtotal');
const taxRow = document.getElementById('taxRow');
const taxLabel = document.getElementById('taxLabel');
const taxAmount = document.getElementById('taxAmount');
const totalAmount = document.getElementById('totalAmount');
const paymentTerms = document.getElementById('paymentTerms');
const invoiceNotes = document.getElementById('invoiceNotes');

// ===== State =====
let selectedFile = null;
let currentData = null;

// ===== API Configuration =====
const API_URL = window.location.origin;

// ===== File Upload Handlers =====
uploadZone.addEventListener('click', (e) => {
    if (e.target !== browseBtn) {
        fileInput.click();
    }
});

browseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
});

// ===== Drag & Drop =====
uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('drag-over');
});

uploadZone.addEventListener('dragleave', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('drag-over');
});

uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('drag-over');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
});

// ===== File Handling =====
function handleFile(file) {
    const validTypes = [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
        'image/bmp',
        'image/tiff'
    ];

    const validExtensions = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.bmp', '.tiff'];
    const fileExtension = '.' + file.name.split('.').pop().toLowerCase();

    if (!validTypes.includes(file.type) && !validExtensions.includes(fileExtension)) {
        showToast('Please upload a valid document (PDF or image)', 'error');
        return;
    }

    selectedFile = file;
    fileName.textContent = file.name;
    fileSize.textContent = formatFileSize(file.size);

    uploadZone.style.display = 'none';
    filePreview.classList.add('visible');
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ===== Remove File =====
removeFile.addEventListener('click', () => {
    selectedFile = null;
    fileInput.value = '';
    filePreview.classList.remove('visible');
    uploadZone.style.display = 'flex';
});

// ===== Process Document =====
processBtn.addEventListener('click', async () => {
    if (!selectedFile) return;

    // Show processing state
    filePreview.classList.remove('visible');
    processingState.classList.add('visible');

    try {
        const formData = new FormData();
        formData.append('file', selectedFile);

        const response = await fetch(`${API_URL}/api/upload`, {
            method: 'POST',
            body: formData
        });

        const text = await response.text();
        let data;

        try {
            data = JSON.parse(text);
        } catch (e) {
            console.error('Response text:', text);
            throw new Error(`Invalid response from server. Status: ${response.status}`);
        }

        if (!response.ok) {
            throw new Error(data.detail || `Server error: ${response.status}`);
        }
        currentData = data;

        // Hide processing, show results
        processingState.classList.remove('visible');
        emptyState.classList.add('hidden');
        outputContent.classList.add('visible');
        outputActions.classList.add('visible');

        // Display data
        displayStructuredData(data.structured_output);
        rawText.textContent = data.raw_text || 'No text extracted';

        showToast('Document processed successfully!', 'success');

        // Reset upload area for next file
        uploadZone.style.display = 'flex';
        selectedFile = null;
        fileInput.value = '';

    } catch (error) {
        console.error('Error:', error);
        processingState.classList.remove('visible');
        filePreview.classList.add('visible');
        uploadZone.style.display = 'none';
        showToast(`Error: ${error.message}`, 'error');
    }
});

// ===== JSON Display =====
function displayStructuredData(data) {
    const html = syntaxHighlight(JSON.stringify(data, null, 2));
    jsonViewer.innerHTML = html;

    // Also render invoice view
    renderInvoiceView(data);
}

// ===== Invoice View Rendering =====
function renderInvoiceView(data) {
    const currency = data.currency || 'USD';

    // Vendor info
    if (data.vendor) {
        vendorName.textContent = data.vendor.name || 'Unknown Vendor';
        vendorAddress.textContent = data.vendor.address || '';
        vendorEmail.textContent = data.vendor.email || '';
        vendorPhone.textContent = data.vendor.phone ? ` | ${data.vendor.phone}` : '';
    } else {
        vendorName.textContent = 'Unknown Vendor';
        vendorAddress.textContent = '';
        vendorEmail.textContent = '';
        vendorPhone.textContent = '';
    }

    // Invoice meta
    invoiceNumber.textContent = data.invoice_number || '-';
    invoiceDate.textContent = formatDate(data.invoice_date);
    dueDate.textContent = formatDate(data.due_date);

    // Customer info
    if (data.customer) {
        customerName.textContent = data.customer.name || '-';
        customerAddress.textContent = data.customer.address || '';
    } else {
        customerName.textContent = '-';
        customerAddress.textContent = '';
    }

    // Line items
    lineItemsBody.innerHTML = '';
    if (data.line_items && Array.isArray(data.line_items)) {
        data.line_items.forEach(item => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHtml(item.description || '-')}</td>
                <td class="text-center">${item.quantity || '-'}</td>
                <td class="text-right">${formatCurrency(item.unit_price, currency)}</td>
                <td class="text-right">${formatCurrency(item.amount, currency)}</td>
            `;
            lineItemsBody.appendChild(row);
        });
    } else {
        const row = document.createElement('tr');
        row.innerHTML = '<td colspan="4" class="text-center">No line items</td>';
        lineItemsBody.appendChild(row);
    }

    // Summary
    subtotal.textContent = formatCurrency(data.subtotal, currency);

    if (data.tax_amount !== null && data.tax_amount !== undefined) {
        taxRow.style.display = 'flex';
        if (data.tax_rate) {
            taxLabel.textContent = `Tax (${data.tax_rate}%):`;
        } else {
            taxLabel.textContent = 'Tax:';
        }
        taxAmount.textContent = formatCurrency(data.tax_amount, currency);
    } else {
        taxRow.style.display = 'none';
    }

    totalAmount.textContent = formatCurrency(data.total, currency);

    // Footer
    if (data.payment_terms) {
        paymentTerms.textContent = `Payment Terms: ${data.payment_terms}`;
        paymentTerms.style.display = 'block';
    } else {
        paymentTerms.style.display = 'none';
    }

    if (data.notes) {
        invoiceNotes.textContent = `Notes: ${data.notes}`;
        invoiceNotes.style.display = 'block';
    } else {
        invoiceNotes.style.display = 'none';
    }
}

// ===== Helper Functions =====
function formatDate(dateStr) {
    if (!dateStr) return '-';
    try {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    } catch {
        return dateStr;
    }
}

function formatCurrency(amount, currency = 'USD') {
    if (amount === null || amount === undefined) return '-';
    try {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency
        }).format(amount);
    } catch {
        return `${currency} ${amount}`;
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function syntaxHighlight(json) {
    // Escape HTML
    json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Add syntax highlighting
    json = json.replace(
        /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
        function (match) {
            let cls = 'json-number';
            if (/^"/.test(match)) {
                if (/:$/.test(match)) {
                    cls = 'json-key';
                    // Remove the colon for styling, we'll add it back
                    match = match.slice(0, -1);
                    return `<span class="${cls}">${match}</span>:`;
                } else {
                    cls = 'json-string';
                }
            } else if (/true|false/.test(match)) {
                cls = 'json-boolean';
            } else if (/null/.test(match)) {
                cls = 'json-null';
            }
            return `<span class="${cls}">${match}</span>`;
        }
    );

    // Highlight brackets
    json = json.replace(/([{}\[\]])/g, '<span class="json-bracket">$1</span>');

    // Wrap lines
    const lines = json.split('\n');
    return lines.map(line => `<span class="json-line">${line}</span>`).join('\n');
}

// ===== Tabs =====
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const tabId = btn.dataset.tab;

        // Update active tab button
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        // Update active tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tabId}Tab`).classList.add('active');
    });
});

// ===== Copy to Clipboard =====
copyBtn.addEventListener('click', async () => {
    if (!currentData) return;

    try {
        await navigator.clipboard.writeText(JSON.stringify(currentData.structured_output, null, 2));
        showToast('Copied to clipboard!', 'success');
    } catch (error) {
        showToast('Failed to copy', 'error');
    }
});

// ===== Download JSON =====
downloadBtn.addEventListener('click', () => {
    if (!currentData) return;

    const blob = new Blob([JSON.stringify(currentData.structured_output, null, 2)], {
        type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentData.filename.split('.')[0]}_extracted.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('JSON downloaded!', 'success');
});

// ===== Export to CSV =====
exportCsvBtn.addEventListener('click', async () => {
    if (!currentData || !currentData.structured_output) return;

    try {
        const response = await fetch(`${API_URL}/api/export/csv`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(currentData.structured_output)
        });

        if (!response.ok) {
            throw new Error('Export failed');
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `invoice_${currentData.structured_output.invoice_number || 'export'}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('CSV exported!', 'success');
    } catch (error) {
        console.error('CSV export error:', error);
        showToast('Failed to export CSV', 'error');
    }
});

// ===== Export to Excel =====
exportExcelBtn.addEventListener('click', async () => {
    if (!currentData || !currentData.structured_output) return;

    try {
        const response = await fetch(`${API_URL}/api/export/excel`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(currentData.structured_output)
        });

        if (!response.ok) {
            throw new Error('Export failed');
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `invoice_${currentData.structured_output.invoice_number || 'export'}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('Excel exported!', 'success');
    } catch (error) {
        console.error('Excel export error:', error);
        showToast('Failed to export Excel', 'error');
    }
});

// ===== Toast Notification =====
function showToast(message, type = 'success') {
    toastMessage.textContent = message;
    toast.className = 'toast visible ' + type;

    setTimeout(() => {
        toast.classList.remove('visible');
    }, 3000);
}

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', () => {
    // Any initialization code
    console.log('Document AI initialized');
});
