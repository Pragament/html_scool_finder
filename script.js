let schools = [];
let selectedForCompare = [];

// Initialize application and fetch data from remote JSON source
async function init() {
    try {
        const response = await fetch('school.json');
        if (!response.ok) throw new Error('Network failure during data retrieval.');
        schools = await response.json();
        setupEventListeners();
        renderSchools();
    } catch (error) {
        console.error('Initialization Error:', error);
        document.getElementById('schoolGrid').innerText = 'Failed to load school registries.';
    }
}

// Helper: compute distance between two sets of coordinates using Haversine formula
function getDistanceFromLatLon(lat1, lon1, lat2, lon2) {
    const R = 6371; // radius of the Earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function getCenterFromPincode(pincode) {
    const match = schools.find(s => s.pincode === pincode);
    return match ? { lat: match.lat, lon: match.lon } : null;
}

function filterSchools() {
    let filtered = [...schools];
    const searchTerm = document.getElementById('searchInput').value.toLowerCase().trim();
    const pincodeVal = document.getElementById('pincodeFilter').value.trim();
    const radiusVal = parseInt(document.getElementById('radiusKm').value);
    const minFee = parseFloat(document.getElementById('minFee').value) || 0;
    const maxFee = parseFloat(document.getElementById('maxFee').value) || 9999999;
    const minResult = parseFloat(document.getElementById('minResult').value);
    const minArea = parseFloat(document.getElementById('minArea').value);
    const minTeachers = parseFloat(document.getElementById('minTeachers').value);
    const minClassrooms = parseFloat(document.getElementById('minClassrooms').value);

    if (searchTerm) {
        filtered = filtered.filter(s => s.name.toLowerCase().includes(searchTerm) || s.city.toLowerCase().includes(searchTerm));
    }

    filtered = filtered.filter(s => s.feeAnnual >= minFee && s.feeAnnual <= maxFee);

    if (!isNaN(minResult)) filtered = filtered.filter(s => s.class10Result >= minResult);
    if (!isNaN(minArea)) filtered = filtered.filter(s => s.campusArea >= minArea);
    if (!isNaN(minTeachers)) filtered = filtered.filter(s => s.totalTeachers >= minTeachers);
    if (!isNaN(minClassrooms)) filtered = filtered.filter(s => s.totalClassrooms >= minClassrooms);

    if (pincodeVal && radiusVal > 0) {
        const center = getCenterFromPincode(pincodeVal);
        if (center) {
            filtered = filtered.filter(school => {
                const dist = getDistanceFromLatLon(center.lat, center.lon, school.lat, school.lon);
                return dist <= radiusVal;
            });
        } else {
            filtered = filtered.filter(s => s.pincode === pincodeVal);
        }
    } else if (pincodeVal && radiusVal === 0) {
        filtered = filtered.filter(s => s.pincode === pincodeVal);
    }

    const sortType = document.getElementById('sortBy').value;
    if (sortType === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortType === 'fee') filtered.sort((a, b) => a.feeAnnual - b.feeAnnual);
    else if (sortType === 'result') filtered.sort((a, b) => b.class10Result - a.class10Result);
    else if (sortType === 'area') filtered.sort((a, b) => b.campusArea - a.campusArea);

    return filtered;
}

function renderSchools() {
    const filtered = filterSchools();
    const grid = document.getElementById('schoolGrid');
    document.getElementById('resultCount').innerText = `(${filtered.length} schools)`;

    if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:60px;">🏫 No schools match your criteria</div>`;
        return;
    }

    grid.innerHTML = filtered.map(school => {
        const isSelected = selectedForCompare.includes(school.id);
        const compareBtnText = isSelected ? '<i class="fas fa-minus-circle"></i> Remove' : '<i class="fas fa-plus-circle"></i> Compare';
        const activeClass = isSelected ? 'style="background:#ffdddd; border-color:#e53e3e;"' : '';
        
        return `
            <div class="school-card" data-id="${school.id}">
                <div class="card-header">
                    <div class="school-name">${school.name}</div>
                    <div class="school-pincode"><i class="fas fa-map-marker-alt"></i> ${school.city} | PIN: ${school.pincode}</div>
                </div>
                <div class="card-body">
                    <div class="info-row"><span>📖 Annual Fee:</span><span><strong>₹${school.feeAnnual.toLocaleString()}</strong></span></div>
                    <div class="info-row"><span>📊 Class X Result:</span><span>${school.class10Result}%</span></div>
                    <div class="info-row"><span>📐 Campus area:</span><span>${school.campusArea} sq.m</span></div>
                    <div class="info-row"><span>👩‍🏫 Teachers:</span><span>${school.totalTeachers}</span></div>
                    <div class="info-row"><span>🏫 Classrooms:</span><span>${school.totalClassrooms}</span></div>
                    <div class="badge">Affiliation: ${school.affiliationNo}</div>
                    <div class="compare-check">
                        <button class="compare-btn" data-id="${school.id}" ${activeClass}>${compareBtnText}</button>
                        <button class="view-detail-btn" data-id="${school.id}"><i class="fas fa-info-circle"></i> Details</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    attachDynamicListeners();
}

function attachDynamicListeners() {
    document.querySelectorAll('.view-detail-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            showSchoolDetail(parseInt(btn.getAttribute('data-id')));
        });
    });

    document.querySelectorAll('.compare-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleCompare(parseInt(btn.getAttribute('data-id')));
        });
    });

    document.querySelectorAll('.school-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (e.target.closest('.compare-btn') || e.target.closest('.view-detail-btn')) return;
            showSchoolDetail(parseInt(card.getAttribute('data-id')));
        });
    });
}

function showSchoolDetail(id) {
    const school = schools.find(s => s.id === id);
    if (!school) return;
    
    const content = document.getElementById('detailContent');
    content.innerHTML = `
        <h2>${school.name}</h2>
        <hr>
        <table class="detail-table">
            ${Object.entries({
                '🏫 Address': school.address,
                '📍 Pincode': school.pincode,
                '📞 Principal': school.principal,
                '🔢 Affiliation No': school.affiliationNo,
                '💰 Annual Fee': `₹${school.feeAnnual.toLocaleString()}`,
                '📊 Class X Result': `${school.class10Result}%`,
                '📐 Campus Area': `${school.campusArea} sq.m`,
                '👩‍🏫 Total Teachers': school.totalTeachers,
                '🏫 Classrooms': school.totalClassrooms,
                '📚 Library': school.library,
                '🔬 Labs': school.labs,
                '🚻 Toilets (Girls/Boys)': school.toilets,
                '🧑‍🏫 Special Educator': school.specialEducator,
                '💬 Counsellor': school.counselor,
                '🔥 Fire Safety Cert': school.fireSafety || 'Valid',
                '🏗 Building Safety': school.buildingSafety || 'Valid',
                '🌐 Website': `<a href="https://${school.website}" target="_blank">${school.website}</a>`
            }).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}
        </table>
    `;
    document.getElementById('detailModal').style.display = 'flex';
}

function toggleCompare(id) {
    if (selectedForCompare.includes(id)) {
        selectedForCompare = selectedForCompare.filter(i => i !== id);
    } else {
        if (selectedForCompare.length >= 2) {
            alert('You can compare only 2 schools at a time. Remove one first.');
            return;
        }
        selectedForCompare.push(id);
    }
    renderSchools();
}

function showCompare() {
    if (selectedForCompare.length !== 2) {
        alert('Please select exactly 2 schools to compare.');
        return;
    }
    const schoolA = schools.find(s => s.id === selectedForCompare[0]);
    const schoolB = schools.find(s => s.id === selectedForCompare[1]);
    if (!schoolA || !schoolB) return;

    const content = document.getElementById('compareContent');
    const fields = [
        { label: 'School Name', key: 'name' },
        { label: 'Fee (Annual)', key: 'feeAnnual', format: v => `₹${v.toLocaleString()}` },
        { label: 'Class X Result %', key: 'class10Result', format: v => `${v}%` },
        { label: 'Campus Area (sq.m)', key: 'campusArea' },
        { label: 'Total Teachers', key: 'totalTeachers' },
        { label: 'Classrooms', key: 'totalClassrooms' },
        { label: 'Principal', key: 'principal' },
        { label: 'Special Educator', key: 'specialEducator' },
        { label: 'Counselor', key: 'counselor' },
        { label: 'Library', key: 'library' },
        { label: 'Safety Certificates', key: 'fireSafety' },
        { label: 'Pincode', key: 'pincode' }
    ];

    content.innerHTML = `
        <table class="compare-table">
            <tr><th>Parameter</th><th>${schoolA.name}</th><th>${schoolB.name}</th></tr>
            ${fields.map(f => {
                let valA = schoolA[f.key];
                let valB = schoolB[f.key];
                if (f.format) { valA = f.format(valA); valB = f.format(valB); }
                return `<tr><td>${f.label}</td><td>${valA ?? 'NA'}</td><td>${valB ?? 'NA'}</td></tr>`;
            }).join('')}
        </table>
        <div style="margin-top:20px; text-align:center">
            <button class="btn btn-outline" id="clearCompareBtn">Clear Comparison</button>
        </div>
    `;
    
    document.getElementById('compareModal').style.display = 'flex';
    
    document.getElementById('clearCompareBtn')?.addEventListener('click', () => {
        selectedForCompare = [];
        renderSchools();
        document.getElementById('compareModal').style.display = 'none';
    });
}

function resetFilters() {
    document.getElementById('searchInput').value = '';
    document.getElementById('pincodeFilter').value = '';
    document.getElementById('radiusKm').value = '0';
    document.getElementById('minFee').value = '0';
    document.getElementById('maxFee').value = '200000';
    document.getElementById('minResult').value = '';
    document.getElementById('minArea').value = '';
    document.getElementById('minTeachers').value = '';
    document.getElementById('minClassrooms').value = '';
    document.getElementById('sortBy').value = 'name';
    renderSchools();
}

function setupEventListeners() {
    document.getElementById('applyFiltersBtn').addEventListener('click', renderSchools);
    document.getElementById('resetFiltersBtn').addEventListener('click', resetFilters);
    document.getElementById('compareSelectedBtn').addEventListener('click', showCompare);
    document.getElementById('closeDetailModal').addEventListener('click', () => document.getElementById('detailModal').style.display = 'none');
    document.getElementById('closeCompareModal').addEventListener('click', () => document.getElementById('compareModal').style.display = 'none');
    
    window.addEventListener('click', (e) => {
        if (e.target === document.getElementById('detailModal')) document.getElementById('detailModal').style.display = 'none';
        if (e.target === document.getElementById('compareModal')) document.getElementById('compareModal').style.display = 'none';
    });
}



// Fire application initialization after script processing
window.addEventListener('DOMContentLoaded', init);