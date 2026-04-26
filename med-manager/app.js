// --- State Management ---
let state = {
    medications: JSON.parse(localStorage.getItem('meds')) || [
        { id: 1, name: '阿托伐他汀钙片', spec: '20mg/片', dose: 1, frequency: 1, stock: 15, expiry: '2025-12-31', times: ['evening'], tips: '餐后服用' },
        { id: 2, name: '二甲双胍缓释片', spec: '0.5g/片', dose: 2, frequency: 2, stock: 4, expiry: '2025-10-15', times: ['morning', 'evening'], tips: '忌酒' }
    ],
    vitals: JSON.parse(localStorage.getItem('vitals')) || [
        { date: '04-20', sys: 135, dia: 88 },
        { date: '04-21', sys: 132, dia: 85 },
        { date: '04-22', sys: 130, dia: 84 },
        { date: '04-23', sys: 128, dia: 82 },
        { date: '04-24', sys: 126, dia: 80 }
    ],
    logs: JSON.parse(localStorage.getItem('logs')) || [],
    settings: JSON.parse(localStorage.getItem('settings')) || {
        followUpDate: '',
        caregiverMode: false
    }
};

function saveState() {
    localStorage.setItem('meds', JSON.stringify(state.medications));
    localStorage.setItem('logs', JSON.stringify(state.logs));
    localStorage.setItem('vitals', JSON.stringify(state.vitals));
    localStorage.setItem('settings', JSON.stringify(state.settings));
}

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    initApp();
    renderAll();
    setupEventListeners();
});

function initApp() {
    // Set current date
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('currentDate').innerText = new Date().toLocaleDateString('zh-CN', options);
    
    // Sync caregiver mode UI
    const modeSwitch = document.getElementById('modeSwitch');
    modeSwitch.checked = state.settings.caregiverMode;
    updateModeUI(state.settings.caregiverMode);
}

// --- Rendering ---
function renderAll() {
    renderMedHub();
    renderInventory();
    renderFollowup();
}

function renderMedHub() {
    const slots = {
        morning: document.getElementById('list-morning'),
        noon: document.getElementById('list-noon'),
        evening: document.getElementById('list-evening'),
        bedtime: document.getElementById('list-bedtime')
    };

    // Clear lists
    Object.values(slots).forEach(el => el.innerHTML = '');

    const todayStr = new Date().toISOString().split('T')[0];
    const todayLogs = state.logs.filter(log => log.date === todayStr);

    let doneCount = 0;
    let totalScheduled = 0;

    state.medications.forEach(med => {
        med.times.forEach(time => {
            totalScheduled++;
            const isDone = todayLogs.some(log => log.medId === med.id && log.timeSlot === time);
            if (isDone) doneCount++;

            const card = document.createElement('div');
            card.className = `med-card ${isDone ? 'done' : ''}`;
            card.innerHTML = `
                <div class="med-info">
                    <h4>${med.name}</h4>
                    <p class="med-dose">${med.spec} | 每次 ${med.dose} 片</p>
                    ${med.tips ? `<span class="med-tips">${med.tips}</span>` : ''}
                </div>
                ${isDone ? '<i data-lucide="check-circle" class="text-success"></i>' : 
                `<button class="btn-check" onclick="takeMed(${med.id}, '${time}')">我已服药</button>`}
            `;
            slots[time].appendChild(card);
        });
    });

    // Update stats
    document.getElementById('count-done').innerText = doneCount;
    document.getElementById('count-pending').innerText = totalScheduled - doneCount;
    const rate = totalScheduled > 0 ? Math.round((doneCount / totalScheduled) * 100) : 0;
    document.getElementById('today-rate').innerText = `${rate}%`;
    
    lucide.createIcons();
}

function renderInventory() {
    const list = document.getElementById('inventory-list');
    list.innerHTML = '';

    let lowStockCount = 0;

    state.medications.forEach(med => {
        const dailyDose = med.frequency * med.dose;
        const daysLeft = Math.floor(med.stock / dailyDose);
        
        let statusClass = '';
        if (daysLeft <= 3) {
            statusClass = daysLeft <= 1 ? 'danger' : 'warning';
            lowStockCount++;
        }

        const card = document.createElement('div');
        card.className = `inventory-card ${statusClass}`;
        card.innerHTML = `
            ${statusClass ? `<span class="warning-badge">${daysLeft === 0 ? '已耗尽' : '库存不足'}</span>` : ''}
            <div class="inv-header">
                <h4>${med.name}</h4>
                <i data-lucide="package" class="${statusClass ? 'text-danger' : 'text-primary'}"></i>
            </div>
            <div class="inv-stats">
                <div class="inv-stat-item">
                    <span class="inv-stat-label">当前库存</span>
                    <span class="inv-stat-value">${med.stock} 片</span>
                </div>
                <div class="inv-stat-item">
                    <span class="inv-stat-label">预计可用</span>
                    <span class="inv-stat-value">${daysLeft} 天</span>
                </div>
            </div>
            <p class="subtitle" style="margin-top: 1rem; font-size: 0.75rem;">有效期至: ${med.expiry}</p>
        `;
        list.appendChild(card);
    });

    const alertText = document.getElementById('low-stock-alert');
    const renewalBridge = document.getElementById('renewal-bridge');
    
    if (lowStockCount > 0) {
        alertText.innerHTML = `<i data-lucide="alert-triangle" style="display:inline; width:16px;"></i> 有 ${lowStockCount} 种药品库存紧张！`;
        alertText.className = 'alert-text text-danger';
        renewalBridge.style.display = 'flex';
    } else {
        alertText.innerText = '库存充足';
        alertText.className = 'alert-text text-success';
        renewalBridge.style.display = 'none';
    }
    
    lucide.createIcons();
}

function renderFollowup() {
    const dateInput = document.getElementById('followUpDate');
    const countdown = document.getElementById('followUpCountdown');
    
    dateInput.value = state.settings.followUpDate;
    
    if (state.settings.followUpDate) {
        const diff = new Date(state.settings.followUpDate) - new Date();
        const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
        
        if (days < 0) {
            countdown.innerText = `已逾期 ${Math.abs(days)} 天`;
            countdown.style.background = 'var(--danger-light)';
            countdown.style.color = 'var(--danger)';
        } else if (days <= 7) {
            countdown.innerText = `距离复诊还有 ${days} 天`;
            countdown.style.background = 'var(--warning-light)';
            countdown.style.color = 'var(--warning)';
        } else {
            countdown.innerText = `距离复诊还有 ${days} 天`;
            countdown.style.background = 'var(--primary-light)';
            countdown.style.color = 'var(--primary)';
        }
    }

    renderComplianceChart();
    renderVitalsChart();
}

let vitalsChartInstance = null;
function renderVitalsChart() {
    const ctx = document.getElementById('vitalsChart').getContext('2d');
    if (vitalsChartInstance) vitalsChartInstance.destroy();

    vitalsChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: state.vitals.map(v => v.date),
            datasets: [
                {
                    label: '收缩压',
                    data: state.vitals.map(v => v.sys),
                    borderColor: '#ef4444',
                    tension: 0.3
                },
                {
                    label: '舒张压',
                    data: state.vitals.map(v => v.dia),
                    borderColor: '#2563eb',
                    tension: 0.3
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } }
        }
    });
}

window.addVitals = function() {
    const sys = document.getElementById('bp-sys').value;
    const dia = document.getElementById('bp-dia').value;
    if (!sys || !dia) return;

    const date = new Date().toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }).replace('/', '-');
    state.vitals.push({ date, sys: parseInt(sys), dia: parseInt(dia) });
    if (state.vitals.length > 7) state.vitals.shift();
    saveState();
    renderVitalsChart();
    showToast('血压记录成功', 'success');
};

window.simulateRenewal = function() {
    showToast('正在连接互联网医院...', 'info');
    setTimeout(() => {
        showToast('医生已接诊，正在审核续方清单', 'info');
        setTimeout(() => {
            showToast('续方成功！药师已完成配药，快递配送中', 'success');
            // Mock stock replenishment
            state.medications.forEach(m => {
                if (m.stock <= 5) m.stock += 30;
            });
            saveState();
            renderAll();
        }, 2000);
    }, 1500);
};

let complianceChartInstance = null;
function renderComplianceChart() {
    const ctx = document.getElementById('complianceChart').getContext('2d');
    
    // Mock data for the last 7 days
    const labels = [];
    const data = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        labels.push(d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }));
        // Randomly simulate compliance between 70% and 100%
        data.push(80 + Math.floor(Math.random() * 21));
    }

    if (complianceChartInstance) complianceChartInstance.destroy();

    complianceChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: '服药依从性 (%)',
                data: data,
                backgroundColor: '#2563eb',
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, max: 100 }
            }
        }
    });
}

// --- Actions ---
window.takeMed = function(medId, timeSlot) {
    const todayStr = new Date().toISOString().split('T')[0];
    
    // Update inventory
    const med = state.medications.find(m => m.id === medId);
    if (med) {
        if (med.stock >= med.dose) {
            med.stock -= med.dose;
            state.logs.push({ medId, timeSlot, date: todayStr, timestamp: new Date().getTime() });
            saveState();
            renderAll();
            showToast(`已成功登记: ${med.name}`, 'success');
            
            // Caregiver mode simulation: abnormal check
            if (state.settings.caregiverMode) {
                // Simulate periodic check
            }
        } else {
            showToast(`库存不足！请及时补充 ${med.name}`, 'error');
        }
    }
};

function updateModeUI(isCaregiver) {
    const badge = document.getElementById('caregiverBadge');
    const title = document.getElementById('pageTitle');
    
    if (isCaregiver) {
        badge.style.display = 'flex';
        title.innerText = '被照护者用药计划';
        document.body.style.border = '4px solid var(--primary)';
    } else {
        badge.style.display = 'none';
        title.innerText = '今日服药计划';
        document.body.style.border = 'none';
    }
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'info';
    if (type === 'success') icon = 'check-circle';
    if (type === 'error') icon = 'alert-circle';
    
    toast.innerHTML = `
        <i data-lucide="${icon}"></i>
        <span>${message}</span>
    `;
    container.appendChild(toast);
    lucide.createIcons();
    
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// --- Events ---
function setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.nav-links li').forEach(li => {
        li.addEventListener('click', () => {
            document.querySelectorAll('.nav-links li').forEach(el => el.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
            
            li.classList.add('active');
            const tabId = li.getAttribute('data-tab') + '-tab';
            document.getElementById(tabId).classList.add('active');
            
            // Re-render chart if switching to followup
            if (li.getAttribute('data-tab') === 'followup') {
                setTimeout(renderComplianceChart, 100);
            }
        });
    });

    // Caregiver mode
    document.getElementById('modeSwitch').addEventListener('change', (e) => {
        state.settings.caregiverMode = e.target.checked;
        saveState();
        updateModeUI(e.target.checked);
        
        if (e.target.checked) {
            showToast('已切换至亲情代管模式', 'info');
            // Simulate an abnormal reminder
            setTimeout(() => {
                showToast('【异常提醒】被照护者 1 小时前未按时服用“二甲双胍”', 'error');
            }, 2000);
        }
    });

    // Follow-up date change
    document.getElementById('followUpDate').addEventListener('change', (e) => {
        state.settings.followUpDate = e.target.value;
        saveState();
        renderFollowup();
    });

    // Modal logic
    const modal = document.getElementById('addModal');
    document.getElementById('openAddModal').addEventListener('click', () => modal.style.display = 'block');
    document.querySelector('.close-btn').addEventListener('click', () => modal.style.display = 'none');
    window.onclick = (e) => { if (e.target == modal) modal.style.display = 'none'; };

    // Form submission
    document.getElementById('addMedForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        
        const times = [];
        e.target.querySelectorAll('input[name="times"]:checked').forEach(cb => times.push(cb.value));
        
        if (times.length === 0) {
            showToast('请至少选择一个服药时段', 'error');
            return;
        }

        const newMed = {
            id: Date.now(),
            name: formData.get('name'),
            spec: formData.get('spec'),
            dose: parseInt(formData.get('dose')),
            frequency: 1, // Defaulting to simple freq for demo
            stock: parseInt(formData.get('stock')),
            expiry: formData.get('expiry'),
            times: times,
            tips: formData.get('tips')
        };

        state.medications.push(newMed);
        saveState();
        renderAll();
        modal.style.display = 'none';
        e.target.reset();
        showToast('药品添加成功', 'success');
    });
}
