document.addEventListener('DOMContentLoaded', function() {
    // Navigation functionality

    // Add after line 1
    let lastUpdateTimestamp = null;
    

    function getActiveFilter() {
        const activeTab = document.querySelector('.tab.active');
        return activeTab ? activeTab.dataset.status : 'all';
    }

    const POLL_INTERVAL = 5000; // 5 seconds
    let pollIntervalId = null;

    // Add the new function here (new line ~53)
function sendAssignmentNotification(userId, assignmentDetails) {
    return fetch('/admin/send_assignment_notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            user_id: userId,
            assignment_id: assignmentDetails.request_id,
            due_date: assignmentDetails.due_date,
            notes: assignmentDetails.notes
        })
    })
    .then(res => res.json());
}

document.querySelectorAll('.menu-item').forEach(item => {
    item.addEventListener('click', function() {
         document.querySelectorAll('.menu-item').forEach(i => i.classList.remove('active'));
        // Add active class to the clicked menu item
        this.classList.add('active');
        // Hide all sections
        document.querySelectorAll('.content-section').forEach(section => {
            section.style.display = 'none';
        });
        // Show the selected section
        const contentId = this.getAttribute('data-content') + '-content';
        document.getElementById(contentId).style.display = 'block';

        // Section-specific logic
        if (contentId === 'assignments-content') {
            const activeTab = document.querySelector('#assignments-content .tab.active');
            const filter = activeTab ? activeTab.getAttribute('data-filter') : 'all';
            const status = activeTab ? activeTab.getAttribute('data-status') || 'all' : 'all';
            renderAssignments(filter, status);
        }
         if (contentId === 'donations-content') {
            fetchDonations();
        }
        if (contentId === 'emergency-contacts-content') {
            renderEmergencyContacts();
        }
    });
});

// Tab click logic for assignments
document.querySelectorAll('#assignments-content .tab').forEach(tab => {
    tab.addEventListener('click', function() {
        document.querySelectorAll('#assignments-content .tab').forEach(t => t.classList.remove('active'));
        this.classList.add('active');
        const filter = this.getAttribute('data-filter');
        const status = this.getAttribute('data-status') || 'all';
        renderAssignments(filter, status);
    });
});

    // Tab functionality
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const tabsContainer = this.parentElement;
            tabsContainer.querySelectorAll('.tab').forEach(t => {
                t.classList.remove('active');
            });
            this.classList.add('active');
        });
    });
    
// Replace the existing renderAssignments function (around line 53) with:
function renderAssignments(filter = 'all', status = 'all') {
    const tableBody = document.querySelector('#assignments-table-body');
    if (!tableBody) {
        console.error('Assignments table body not found');
        return;
    }
    
    tableBody.innerHTML = '<tr><td colspan="8">Loading assignments...</td></tr>';

    fetch('/admin/get_assignments')
        .then(res => res.json())
        .then(assignments => {
            let filtered = assignments;
            if (filter !== 'all') {
                filtered = filtered.filter(a => a && a.role && a.role.toLowerCase() === filter);
            }
            if (status !== 'all') {
                filtered = filtered.filter(a => a && a.status && a.status.toLowerCase() === status);
            }
            tableBody.innerHTML = '';
            if (filtered.length === 0) {
                tableBody.innerHTML = '<tr><td colspan="8">No assignments found</td></tr>';
                return;
            }

            filtered.forEach(assignment => {
                if (!assignment) {
                    console.error('Null assignment found:', assignment);
                    return;
                }

                const row = document.createElement('tr');
                row.setAttribute('data-id', assignment.id || '');
                row.innerHTML = `
                    <td>${assignment.id || 'N/A'}</td>
                    <td>${assignment.request_title || 'N/A'}</td>
                    <td>${assignment.assignee_name || 'Not Assigned'}</td>
                    <td><span class="badge ${getRoleBadgeClass(assignment.role)}">
                        ${assignment.role || 'Unknown'}
                    </span></td>
                    <td>${assignment.assigned_by || 'System'}</td>
                    <td>${assignment.assigned_date ? new Date(assignment.assigned_date).toLocaleString() : 'N/A'}</td>
                    <td><span class="status status-${(assignment.status || '').toLowerCase()}">
                        ${assignment.status || 'Unknown'}
                    </span></td>
                    <td>
                        <button class="btn btn-outline btn-view">
                            <i class="fas fa-eye"></i> View
                        </button>
                    </td>
                `;
                tableBody.appendChild(row);
            });
        })
        .catch(err => {
            console.error('Error loading assignments:', err);
            tableBody.innerHTML = '<tr><td colspan="8">Error loading assignments</td></tr>';
        });
}
    // Enhanced logout functionality
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            if (confirm('Admin logout will terminate your current session. Proceed?')) {
                localStorage.clear();
                sessionStorage.clear();
                document.cookie.split(";").forEach(c => {
                    document.cookie = c.replace(/^ +/, "")
                        .replace(/=.*/, `=;expires=${new Date().toUTCString()};path=/`);
                });
                alert('You have been logged out successfully');
                setTimeout(() => {
                    window.location.href = '/logout';
                }, 500);
            }
        });
    }

    // Modal close functionality for all modals
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.modal').forEach(modal => {
                modal.classList.remove('active');
            });
        });
    });

    // Click outside modal to close
    window.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            e.target.classList.remove('active');
        }
    });

    // View functionality for donations
    document.querySelector('#donations-content').addEventListener('click', function(e) {
        if (e.target.closest('.btn-outline')) {
            const row = e.target.closest('tr');
            const id = row.getAttribute('data-id');
            if (!id) {
                console.error('No donation ID found');
                return;
            }
            fetchAndDisplayDetails(id, 'donations');
        }
    });

    // View functionality for other sections
    document.addEventListener('click', function(e) {
        // Handle view buttons for assignments and requests
        if (e.target.closest('.btn-view') || 
            (e.target.classList.contains('fa-eye') && e.target.closest('button'))) {
            const row = e.target.closest('tr');
            const id = row.getAttribute('data-id') || row.cells[0].textContent;
            const tableType = e.target.closest('.content-section').id.replace('-content', '');
            
            if (tableType === 'assignments' || tableType === 'requests') {
                fetchAndDisplayDetails(id, tableType);
            }
        }

        // Handle Approve Request button
        if (e.target.closest('.approve-request')) {
            const button = e.target.closest('.approve-request');
            const requestId = button.getAttribute('data-id');
            if (confirm(`Are you sure you want to approve request #${requestId}? This will make it available for assignment.`)) {
                fetch(`/approve_help_request/${requestId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        alert(data.message || 'Request approved successfully!');
                        const currentStatusFilter = document.querySelector('#requests-content .tabs .tab.active').dataset.status || 'all';
                        renderRequests(currentStatusFilter);
                    } else {
                        alert('Error approving request: ' + (data.message || 'Unknown error'));
                    }
                })
                .catch(err => {
                    console.error('Approve request error:', err);
                    alert('An error occurred while approving the request.');
                });
            }
        }

        // Handle Verify & Complete button
        if (e.target.closest('.btn-verify-complete')) {
            const button = e.target.closest('.btn-verify-complete');
            const requestId = button.getAttribute('data-id');
            if (confirm(`Are you sure you want to verify and complete request #${requestId}?`)) {
                fetch(`/admin_verify_and_complete_request/${requestId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        alert(data.message || 'Request verified and completed successfully!');
                        const currentStatusFilter = document.querySelector('#requests-content .tabs .tab.active').dataset.status || 'all';
                        renderRequests(currentStatusFilter);
                    } else {
                        alert('Error verifying request: ' + (data.message || 'Unknown error'));
                    }
                })
                .catch(err => {
                    console.error('Verify request error:', err);
                    alert('An error occurred while verifying the request.');
                });
            }
        }

        // Add these inside the existing document.addEventListener('click', function(e) { ... }) block
// Handle Complete button
if (e.target.closest('.btn-complete')) {
    const button = e.target.closest('.btn-complete');
    const requestId = button.getAttribute('data-id');
    if (confirm(`Are you sure you want to mark request #${requestId} as completed?`)) {
        fetch(`/admin_verify_and_complete_request/${requestId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert(data.message || 'Request marked as completed successfully!');
                const currentStatusFilter = document.querySelector('#requests-content .tab.active').dataset.status || 'all';
                renderRequests(currentStatusFilter);
                fetchDonations();
            } else {
                alert('Error completing request: ' + (data.message || 'Unknown error'));
            }
        })
        .catch(err => {
            console.error('Complete request error:', err);
            alert('An error occurred while completing the request.');
        });
    }
}


// Handle Reject button
if (e.target.closest('.btn-reject')) {
    const button = e.target.closest('.btn-reject');
    const requestId = button.getAttribute('data-id');
    if (confirm(`Are you sure you want to reject request #${requestId}?`)) {
        fetch(`/admin/reject_request/${requestId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert(data.message || 'Request rejected successfully!');
                const currentStatusFilter = document.querySelector('#requests-content .tab.active').dataset.status || 'all';
                renderRequests(currentStatusFilter);
            } else {
                alert('Error rejecting request: ' + (data.message || 'Unknown error'));
            }
        })
        .catch(err => {
            console.error('Reject request error:', err);
            alert('An error occurred while rejecting the request.');
        });
    }
}
    });


 // Assignment Modal Functionality
    const assignmentModal = document.getElementById('assignment-modal');
    const assigneeType = document.getElementById('assignee-type');
    const assigneeId = document.getElementById('assignee-id');
    const assignmentForm = document.getElementById('assignment-form');
    const submitBtn = document.querySelector('.submit-assignment');


    // Open assignment modal
    document.addEventListener('click', function(e) {
        if (e.target.closest('.btn-primary') && e.target.closest('.btn-primary').textContent.includes('New Assignment')) {
            assignmentModal.classList.add('active');
            assignmentForm.reset();
            assigneeId.disabled = true;
            assigneeType.disabled = false;

            const requestSelect = document.getElementById('request-id');
            requestSelect.innerHTML = '<option value="">Select a request</option>';

            if (typeof helpRequestData !== 'undefined' && Array.isArray(helpRequestData)) {
                helpRequestData.forEach(req => {
                    const option = document.createElement('option');
                    option.value = req.id;
                    option.textContent = `#${req.id} - ${req.type}`;
                    requestSelect.appendChild(option);
                });
            } else {
                console.error("helpRequestData not defined or not an array");
            }
        }
    });

    // Handle assignee type change
assigneeType.addEventListener('change', function () {
    const role = this.value;

    // Reset and disable initially
    assigneeId.innerHTML = '<option value="">Loading...</option>';
    assigneeId.disabled = true;

    if (!role) {
        assigneeId.innerHTML = '<option value="">Select assignee</option>';
        return;
    }

    fetch(`/admin/get_users_by_role?role=${role}`)
        .then(res => {
            if (!res.ok){
                throw new Error("Network response was not OK");
            }
            return res.json();
        })
        .then(data => {
            if (!Array.isArray(data)) {
              throw new Error("Expected array but got: " + JSON.stringify(data));
            }

            assigneeId.innerHTML = '<option value="">Select assignee</option>';
            data.forEach(user => {
                const option = document.createElement('option');
                option.value = user.U_id;
                option.textContent = `${user.name} (${user.email})`;
                assigneeId.appendChild(option);
            });
            assigneeId.disabled = false;
        })
        .catch(err => {
            console.error("Failed to load assignees", err);
            assigneeId.innerHTML = '<option value="">Error loading</option>';
        });
});


    // Assignment form submission handler
    document.querySelector('.submit-assignment').addEventListener('click', async function() {
        const requestId = document.getElementById('request-id').value;
        const userId = document.getElementById('assignee-id').value;
        const role = document.getElementById('assignee-type').value;
        const dueDate = document.getElementById('due-date').value;
        const notes = document.getElementById('assignment-notes').value;

        // Validate required fields
        if (!requestId || !userId || !role || !dueDate) {
            alert('Please fill in all required fields');
            return;
        }

        // Validate role
        if (role !== 'volunteer' && role !== 'donor'  && role !== 'emergency-contact') {
            alert('Invalid role selected');
            return;
        }

        // Validate due date is not in the past
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const selectedDate = new Date(dueDate);
        if (selectedDate < today) {
            alert('Due date cannot be in the past');
            return;
        }

        // Debug logs
        console.log('Form values:', {
            requestId,
            userId,
            role,
            dueDate,
            notes
        });

        const assignmentData = {
            request_id: requestId,
            user_id: userId,
            role: role,
            due_date: dueDate,
            notes: notes
        };

        console.log('Sending assignment data:', assignmentData);

        try {
            const response = await fetch('/admin/assign_request', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(assignmentData)
            });

            const data = await response.json();
            console.log('Server response:', data);

            if (!response.ok) {
                throw new Error(data.message || 'Failed to create assignment');
            }

            if (data.success) {
                alert('Assignment created successfully');
                // Close the modal
                document.getElementById('assignment-modal').classList.remove('active');
                // Reset the form
                document.getElementById('assignment-form').reset();
                // Refresh the assignments table
                renderAssignments();
            } else {
                throw new Error(data.message || 'Failed to create assignment');
            }
        } catch (error) {
            console.error('Assignment error:', error);
            alert(error.message || 'An error occurred while creating the assignment');
        }
    });
    // User Management Functionality
    const userModal = document.getElementById('user-modal');
    const userForm = document.getElementById('user-form');

// Open assignment modal
// Open assignment modal - single event listener
document.addEventListener('click', function(e) {
    if (e.target.closest('.btn-primary') && e.target.closest('.btn-primary').textContent.includes('New Assignment')) {
        assignmentModal.classList.add('active');
        assignmentForm.reset();
        assigneeId.disabled = true;
        assigneeType.disabled = false;

        const requestSelect = document.getElementById('request-id');
        requestSelect.innerHTML = '<option value="">Select a request</option>';

        // Check if helpRequestData exists and is an array
        if (typeof helpRequestData !== 'undefined' && Array.isArray(helpRequestData)) {
            helpRequestData.forEach(req => {
                const option = document.createElement('option');
                option.value = req.id;
                option.textContent = `#${req.id} - ${req.type} (${req.status})`;
                requestSelect.appendChild(option);
            });
        } else {
            console.error("helpRequestData not defined or not an array");
        }
    }
});    // Close User Modal
    document.querySelector('.cancel-user').addEventListener('click', function() {
        userModal.classList.remove('active');
    });

    // Submit User Form
    document.querySelector('.submit-user').addEventListener('click', function() {
        const form = document.getElementById('user-form');
        if (form.checkValidity()) {
            const userId = form.getAttribute('data-user-id');
            const userData = {
                name: document.getElementById('user-name').value.trim(),
                email: document.getElementById('user-email').value.trim(),
                role: document.getElementById('user-role').value,
                status: document.getElementById('user-status').value
            };

            const url = userId ? `/admin/update_user/${userId}` : '/admin/create_user';
            const method = userId ? 'PUT' : 'POST';

            fetch(url, {
                method: method,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(userData)
            })
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                if (data.success) {
                    document.getElementById('user-modal').classList.remove('active');
                    form.reset();
                    form.removeAttribute('data-user-id');
                    renderUsers(); // Refresh the users table
                    alert(userId ? 'User updated successfully!' : 'User created successfully!');
                } else {
                    throw new Error(data.message || 'Error saving user');
                }
            })
            .catch(error => {
                console.error('Error saving user:', error);
                alert(error.message || 'Error saving user. Please try again.');
            });
        } else {
            form.reportValidity();
        }
    });

    // Volunteer/Donor Modal Functionality
    const vdModal = document.getElementById('volunteer-donor-modal');
    const vdForm = document.getElementById('volunteer-donor-form');
    const vdTypeSelect = document.getElementById('vd-type');
    
    // Toggle fields based on type selection
    vdTypeSelect.addEventListener('change', function() {
        document.getElementById('volunteer-fields').style.display = 
            (this.value === 'volunteer' || this.value === 'both') ? 'block' : 'none';
        
        document.getElementById('donor-fields').style.display = 
            (this.value === 'donor' || this.value === 'both') ? 'block' : 'none';
    });
    
    // Open modal
    document.getElementById('add-volunteer-donor-btn').addEventListener('click', function() {
        vdModal.classList.add('active');
        vdForm.reset();
        document.getElementById('volunteer-fields').style.display = 'none';
        document.getElementById('donor-fields').style.display = 'none';
    });
    
    // Close modal
    document.querySelector('.cancel-vd').addEventListener('click', function() {
        vdModal.classList.remove('active');
    });
    
    // Emergency Contact Form Handling
    const ecModal = document.getElementById('emergency-contact-modal');
    const ecForm = document.getElementById('emergency-contact-form');

    // Open modal
    document.getElementById('add-emergency-contact-btn').addEventListener('click', function() {
        ecModal.classList.add('active');
        ecForm.reset();
    });

    // Close modal
    document.querySelector('.cancel-ec').addEventListener('click', function() {
        ecModal.classList.remove('active');
    });
    document.querySelector('[data-content="users"]').addEventListener('click', function() {
    if (document.getElementById('users-content').style.display !== 'none') {
        renderUsers();
    }
});

    // Form submission to Flask
    document.querySelector('.submit-ec').addEventListener('click', async function() {
        const ecForm = document.getElementById('emergency-contact-form');
        if (ecForm.checkValidity()) {
            const formData = {
                name: document.getElementById('ec-name').value.trim(),
                contact: document.getElementById('ec-contact').value.trim(),
                loc: document.getElementById('ec-loc').value.trim()
            };

            try {
                // Send to Flask endpoint with credentials
                const response = await fetch('/admin/add_emergency_contact', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData)
                });

                const result = await response.json();
                
                if (result.success) {
                                ecForm.reset();
                                document.getElementById('emergency-contact-modal').classList.remove('active');
                                renderEmergencyContacts();
                                alert('Contact added successfully!');
                } else {
                    alert(result.message);
                    }
            } catch (error) {
                alert('Error saving contact. Please try again.');
            }
            } else {
            ecForm.reportValidity();
        }
    });

    // Initialize the dashboard
    function renderSampleCharts() {
        console.log('Charts would be rendered here with real data');
    }

    renderSampleCharts();
    // ================== Help Request Filtering by Status ===================
const allTabs = document.querySelectorAll(".tab");
const tableBody = document.querySelector("#requests-content table tbody");

function renderRequests(status = "all") {
    const tableBody = document.querySelector("#requests-content table tbody"); // Ensure tableBody is correctly selected inside function scope
    if (!tableBody) {
        console.error("Request table body not found!");
        return;
    }
    tableBody.innerHTML = '<tr><td colspan="7">Loading requests...</td></tr>';

    fetch(`/admin/get_requests_data?status=${status}`)
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (!data.success || !Array.isArray(data.requests)) {
                console.error("Failed to load requests or malformed data:", data);
                tableBody.innerHTML = '<tr><td colspan="7">Error loading requests.</td></tr>';
                return;
            }

            tableBody.innerHTML = ""; // Clear loading message

            if (data.requests.length === 0) {
                tableBody.innerHTML = `<tr><td colspan="7">No requests found for status: ${status}.</td></tr>`;
                return;
            }

            data.requests.forEach(request => {
                const row = tableBody.insertRow();
                row.setAttribute('data-id', request.id);

                // Determine status display and class
                let displayStatus = request.status;
                let statusClass = request.status ? request.status.toLowerCase() : 'unknown';

                // Only show "Pending Admin Verification" if admin_verification_pending is true and status is not completed
                if (request.admin_verification_pending && request.status !== 'completed') {
                    displayStatus = "Pending Admin Verification";
                    statusClass = 'pending-verification';
                }



                // Only show "Verify & Complete" button if admin_verification_pending is true and status is not completed

                row.innerHTML = `
                    <td>${request.id}</td>
                    <td>${request.type || 'N/A'}</td>
                    <td>${request.submitted_by || 'N/A'}</td>
                    <td>${request.time ? new Date(request.time).toLocaleString() : 'N/A'}</td>
                    <td><span class="status status-${statusClass}">${displayStatus}</span></td>
                    <td>${request.assigned_to ? request.assigned_to : 'Not Yet Assigned'}</td>
                    <td class="actions-cell"></td>
                `;

                const actionsCell = row.querySelector('.actions-cell');
                
                // View Button (always present)
                const viewButton = document.createElement('button');
                viewButton.className = 'btn btn-outline btn-view';
                viewButton.setAttribute('data-id', request.id);
                viewButton.innerHTML = '<i class="fas fa-eye"></i> View';
                actionsCell.appendChild(viewButton);

                // Only show action buttons for approved requests
                if (status === 'approved' || displayStatus === 'approved') {
                    // Complete Button
                    const completeButton = document.createElement('button');
                    completeButton.className = 'btn btn-success btn-complete';
                    completeButton.setAttribute('data-id', request.id);
                    completeButton.innerHTML = '<i class="fas fa-check"></i> Complete';
                    actionsCell.appendChild(completeButton);

                    // Reject Button
                    const rejectButton = document.createElement('button');
                    rejectButton.className = 'btn btn-danger btn-reject';
                    rejectButton.setAttribute('data-id', request.id);
                    rejectButton.innerHTML = '<i class="fas fa-times"></i> Reject';
                    actionsCell.appendChild(rejectButton);
                }

                // Only show Verify & Complete button if admin_verification_pending is true and status is not completed
                if (request.admin_verification_pending && request.status !== 'completed') {
                    const verifyButton = document.createElement('button');
                    verifyButton.className = 'btn btn-success btn-verify-complete';
                    verifyButton.setAttribute('data-id', request.id);
                    verifyButton.innerHTML = '<i class="fas fa-check-circle"></i> Verify & Complete';
                    actionsCell.appendChild(verifyButton);
                }
            });
        })
        .catch(error => {
            console.error("Error fetching requests:", error);
            tableBody.innerHTML = `<tr><td colspan="7">Failed to load requests: ${error.message}</td></tr>`;
        });
}

function renderCompletedRequests() {
    const tbody = document.getElementById("completed-requests-table-body");
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="6">Loading...</td></tr>';

    fetch(`/admin/get_requests_data?status=${status}`)
        .then(response => response.json())
        .then(data => {
            tbody.innerHTML = "";
            if (!data.success || !Array.isArray(data.requests) || data.requests.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6">No completed requests found.</td></tr>';
                return;
            }
        data.requests.forEach(req => {
            const row = document.createElement("tr");
            row.setAttribute('data-id', req.id);
            row.innerHTML = `
                <td>${req.id}</td>
                <td>${req.type}</td>
                <td>${req.submitted_by}</td>
                <td>${req.time ? new Date(req.time).toLocaleString() : 'N/A'}</td>
                <td>${req.status}</td>
                <td>${req.assigned_to || 'Not Assigned'}</td>
                <td>
                    <button class="btn btn-outline btn-view" data-id="${req.id}">
                        <i class="fas fa-eye"></i> View
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
        })
        .catch(() => {
            tbody.innerHTML = '<tr><td colspan="6">Error loading completed requests.</td></tr>';
        });
}

// Initial load of all requests
renderRequests("all");

// Attach click events to tabs
/*allTabs.forEach(tab => {
    tab.addEventListener("click", () => {
        allTabs.forEach(t => t.classList.remove("active"));
        tab.classList.add("active");

        const status = tab.getAttribute("data-status");
        // Always show the main requests table
        //document.getElementById('requests-content').style.display = 'block';

        // Render requests for the selected status (including completed)
        renderRequests(status);
    });
});*/

// Only for requests-content tabs
document.querySelectorAll('#requests-content .tab').forEach(tab => {
    tab.addEventListener('click', function() {
        document.querySelectorAll('#requests-content .tab').forEach(t => t.classList.remove('active'));
        this.classList.add('active');
        const status = this.getAttribute('data-status');
        renderRequests(status);
    });
});

// Only for assignments-content tabs
document.querySelectorAll('#assignments-content .tab').forEach(tab => {
    tab.addEventListener('click', function() {
        document.querySelectorAll('#assignments-content .tab').forEach(t => t.classList.remove('active'));
        this.classList.add('active');
        const filter = this.getAttribute('data-filter');
        const status = this.getAttribute('data-status') || 'all';
        renderAssignments(filter, status);
    });
});

assigneeType.addEventListener('change', function () {
    const role = this.value;

    // Reset and disable initially
    assigneeId.innerHTML = '<option value="">Loading...</option>';
    assigneeId.disabled = true;

    if (!role) {
        assigneeId.innerHTML = '<option value="">Select assignee</option>';
        return;
    }

       if (role === 'emergency-contact') {
        // Fetch emergency contacts
        fetch('/admin/get_emergency_contacts')
            .then(res => res.json())
            .then(data => {
                assigneeId.innerHTML = '<option value="">Select emergency contact</option>';
                if (data.success && Array.isArray(data.contacts)) {
                    data.contacts.forEach(contact => {
                        const option = document.createElement('option');
                        option.value = contact.C_id;
                        option.textContent = `${contact.name} (${contact.contact}, ${contact.loc})`;
                        assigneeId.appendChild(option);
                    });
                    assigneeId.disabled = false;
                } else {
                    assigneeId.innerHTML = '<option value="">No emergency contacts found</option>';
                }
            })
            .catch(err => {
                console.error("Failed to load emergency contacts", err);
                assigneeId.innerHTML = '<option value="">Error loading</option>';
            });
    } else {
        // Fetch users by role (volunteer/donor)
        fetch(`/admin/get_users_by_role?role=${role}`)
            .then(res => {
                if (!res.ok){
                    throw new Error("Network response was not OK");
                }
                return res.json();
            })
            .then(data => {
                if (!Array.isArray(data)) {
                  throw new Error("Expected array but got: " + JSON.stringify(data));
                }

                assigneeId.innerHTML = '<option value="">Select assignee</option>';
                data.forEach(user => {
                    const option = document.createElement('option');
                    option.value = user.U_id;
                    option.textContent = `${user.name} (${user.email})`;
                    assigneeId.appendChild(option);
                });
                assigneeId.disabled = false;
            })
            .catch(err => {
                console.error("Failed to load assignees", err);
                assigneeId.innerHTML = '<option value="">Error loading</option>';
            });
    }    

});

// View Details Functions
async function fetchAndDisplayDetails(id, type) {
    try {
        // Get modal elements
        const modal = document.getElementById('view-details-modal');
        const title = modal.querySelector('#view-modal-title');
        const content = modal.querySelector('#view-modal-content');
        
        if (!modal || !title || !content) {
            throw new Error('Modal elements not found');
        }
        
        // Show loading state
        title.textContent = 'Loading...';
        content.innerHTML = '<p>Loading details...</p>';
        modal.classList.add('active');
        
        let data;
        if (type === 'assignments') {
            const response = await fetch(`/admin/get_assignment_details/${id}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            data = await response.json();
            if (data.error) {
                throw new Error(data.error);
            }
        }
            else if (type === 'requests') {
                // Always fetch latest details from backend
                const response = await fetch(`/admin/get_request_details/${id}`);
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const result = await response.json();
                if (!result.success) {
                    throw new Error(result.message);
                }
                data = result.request;
            }
        else if (type === 'donations') {
            const response = await fetch(`/admin/get_donation_details/${id}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const result = await response.json();
            if (!result.success) {
                throw new Error(result.message);
            }
            data = result.details;
        } else {
            data = await getSampleDataForType(type, id);
        }
        
        // Display the data
        title.textContent = `${typeToTitle(type)} Details - #${id}`;
        content.innerHTML = generateDetailsHTML(type, data);
        
    } catch (error) {
        console.error('Error fetching details:', error);
        const modal = document.getElementById('view-details-modal');
        const content = modal.querySelector('#view-modal-content');
        if (modal && content) {
            content.innerHTML = `
                <div class="alert alert-danger">
                    <p>Error loading details: ${error.message}</p>
                    <p>Please try again later.</p>
                </div>
            `;
        }
    }
}

function typeToTitle(type) {
    const titles = {
        'users': 'User',
        'requests': 'Request',
        'assignments': 'Assignment',
        'volunteers': 'Volunteer',
        'emergency-contacts': 'Emergency Contact'
    };
    return titles[type] || type;
}

// Add this function to admindb.js
function renderUsers() {
    const tableBody = document.querySelector('#users-table-body');
    if (!tableBody) {
        console.error('Users table body not found');
        return;
    }
    
    tableBody.innerHTML = '<tr><td colspan="7">Loading users...</td></tr>';

    fetch('/admin/get_all_users')
        .then(async res => {
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || `HTTP error! status: ${res.status}`);
            }
            return res.json();
        })
        .then(users => {
            console.log('Received users:', users);
            tableBody.innerHTML = '';
            
            if (!Array.isArray(users)) {
                console.error('Expected array of users but got:', users);
                tableBody.innerHTML = '<tr><td colspan="7">Error: Invalid data format</td></tr>';
                return;
            }

            if (users.length === 0) {
                tableBody.innerHTML = '<tr><td colspan="7">No users found</td></tr>';
                return;
            }

            users.forEach(user => {
                try {
                    const row = document.createElement('tr');
                    row.setAttribute('data-id', user.id);
                    row.innerHTML = `
                        <td>${user.id || 'N/A'}</td>
                        <td>${user.name || 'N/A'}</td>
                        <td>${user.email || 'N/A'}</td>
                        <td><span class="badge ${getRoleBadgeClass(user.role)}">
                            ${user.role || 'Unknown'}
                        </span></td>
                        <td><span class="status status-${(user.status || 'active').toLowerCase()}">
                            ${user.status || 'Active'}
                        </span></td>
                        <td>${user.last_active || 'Never'}</td>
                        <td>
                            <button class="btn btn-view" data-id="${user.id}">
                                <i class="fas fa-eye"></i> View
                            </button>
                        </td>
                    `;
                    tableBody.appendChild(row);
                } catch (err) {
                    console.error('Error rendering user row:', err, user);
                }
            });
        })
        .catch(err => {
            console.error('Error loading users:', err);
            tableBody.innerHTML = `<tr><td colspan="7">Error loading users: ${err.message}</td></tr>`;
        });
}

function generateDetailsHTML(type, data) {
    switch(type) {
        case 'assignments':
            return `
                <div class="detail-group">
                    <h4>Assignment Information</h4>
                    <p><strong>Assignment ID:</strong> ${data.id}</p>
                    <p><strong>Request Type:</strong> ${data.request_title}</p>
                    <p><strong>Location:</strong> ${data.location || 'N/A'}</p>
                    <p><strong>Urgency:</strong> ${data.urgency || 'N/A'}</p>
                    <p><strong>Assigned To:</strong> ${data.assignee_name}</p>
                    <p><strong>Role:</strong> <span class="badge ${getRoleBadgeClass(data.role)}">${data.role}</span></p>
                    <p><strong>Assigned By:</strong> ${data.assigned_by || 'System'}</p>
                    <p><strong>Assigned Date:</strong> ${data.assigned_date}</p>
                    <p><strong>Status:</strong> <span class="status status-${data.status.toLowerCase()}">${data.status}</span></p>
                </div>
                <div class="detail-group">
                    <h4>Notes</h4>
                    <p>${data.notes || 'No notes provided'}</p>
                </div>
            `;
        case 'users':
            return `
                <div class="detail-group">
                    <h4>User Information</h4>
                    <p><strong>ID:</strong> ${data.id}</p>
                    <p><strong>Name:</strong> ${data.name}</p>
                    <p><strong>Email:</strong> ${data.email}</p>
                    <p><strong>Role:</strong> <span class="badge ${getRoleBadgeClass(data.role)}">${data.role}</span></p>
                    <p><strong>Address:</strong> ${data.address || 'N/A'}</p>
                </div>
                <div class="detail-group">
                    <h4>Activity</h4>
                    <p><strong>Last Active:</strong> ${data.last_active || 'Never'}</p>
                </div>
            `;
        case 'requests':
            return `
                <div class="detail-group">
                    <h4>Request Details</h4>
                    <p><strong>Type:</strong> ${data.type}</p>
                    <p><strong>Status:</strong> <span class="status status-${data.status.toLowerCase()}">${data.status}</span></p>
                    <p><strong>Submitted By:</strong> ${data.submitted_by || 'Unknown'}</p>
                    <p><strong>Submitted At:</strong> ${data.createdAt ? new Date(data.createdAt).toLocaleString() : 'N/A'}</p>                </div>
                <div class="detail-group">
                    <h4>Description</h4>
                    <p>${data.description}</p>
                </div>
            `;
        case 'donations':
            return `
                <div class="detail-group">
                    <h4>Donation Information</h4>
                    <p><strong>ID:</strong> ${data.donation.D_id}</p>
                    <p><strong>Type:</strong> ${data.donation.type}</p>
                    <p><strong>Amount:</strong> ${data.donation.amnt}</p>
                    <p><strong>Time:</strong> ${data.donation.time}</p>
                    <p><strong>Status:</strong> <span class="status status-${data.donation.status.toLowerCase()}">${data.donation.status}</span></p>
                    <p><strong>Approval:</strong> <span class="approval approval-${data.donation.approval.toLowerCase()}">${data.donation.approval}</span></p>
                    <p><strong>Request ID:</strong> ${data.donation.R_id || 'N/A'}</p>
                </div>
                <div class="detail-group">
                    <h4>Donor Information</h4>
                    <p><strong>Name:</strong> ${data.donor.name}</p>
                    <p><strong>Email:</strong> ${data.donor.email}</p>
                    <p><strong>Address:</strong> ${data.donor.address}</p>
                </div>
                ${data.request ? `
                <div class="detail-group">
                    <h4>Related Request</h4>
                    <p><strong>Title:</strong> ${data.request.title}</p>
                    <p><strong>Description:</strong> ${data.request.description}</p>
                    <p><strong>Status:</strong> <span class="status status-${data.request.status.toLowerCase()}">${data.request.status}</span></p>
                </div>
                ` : ''}
            `;
            
        default:
            return `
                <div class="detail-group">
                    <h4>${typeToTitle(type)} Details</h4>
                    <pre>${JSON.stringify(data, null, 2)}</pre>
                </div>
            `;
    }
}

// Helper function for role badges
function getRoleBadgeClass(role) {
    const roleClasses = {
        'admin': 'badge-danger',
        'volunteer': 'badge-primary',
        'donor': 'badge-success',
        'victim': 'badge-warning',
        'emergency': 'badge-info'
    };
    return roleClasses[role.toLowerCase()] || 'badge-secondary';
}

// Utility function for after database connection
window.addUserToTable = function(userData) {
    const table = document.querySelector('#users-content table');
    const tbody = table.querySelector('tbody') || table.createTBody();
    
    const row = tbody.insertRow();
    row.setAttribute('data-id', userData.id || 'TEMP');
    
    // Cells will match your table structure
    row.insertCell(0).textContent = userData.id || 'TEMP';
    row.insertCell(1).textContent = userData.name;
    row.insertCell(2).textContent = userData.email;
    
    // Role with badge
    const roleCell = row.insertCell(3);
    const roleBadge = document.createElement('span');
    roleBadge.className = 'badge ' + getRoleBadgeClass(userData.role);
    roleBadge.textContent = userData.role.charAt(0).toUpperCase() + userData.role.slice(1);
    roleCell.appendChild(roleBadge);
    
    // Status
    const statusCell = row.insertCell(4);
    const statusSpan = document.createElement('span');
    statusSpan.className = `status status-${userData.status.toLowerCase()}`;
    statusSpan.textContent = userData.status.charAt(0).toUpperCase() + userData.status.slice(1);
    statusCell.appendChild(statusSpan);
    
    // Date
    row.insertCell(5).textContent = new Date(userData.createdAt).toLocaleDateString();
    
    // Actions
    const actionsCell = row.insertCell(6);
    actionsCell.innerHTML = `
        <button class="btn btn-outline btn-view">
            <i class="fas fa-eye"></i> View
        </button>
        <button class="btn btn-outline edit-user" data-id="${userData.id || 'TEMP'}">
            <i class="fas fa-edit"></i>
        </button>
        <button class="btn btn-outline delete-user" data-id="${userData.id || 'TEMP'}">
            <i class="fas fa-trash"></i>
        </button>
    `;
};

window.addAssignmentToTable = function(assignment) {
    const table = document.querySelector('#assignments-content table');
    const tbody = table.querySelector('tbody') || table.createTBody();
    
    const row = tbody.insertRow();
    row.setAttribute('data-id', assignment.id || 'TEMP');
    
    row.insertCell(0).textContent = assignment.id || 'N/A';
    row.insertCell(1).textContent = assignment.requestTitle;
    row.insertCell(2).textContent = assignment.assigneeName;
    row.insertCell(3).textContent = assignment.assignedBy;
    row.insertCell(4).textContent = assignment.assignedDate;
    
    const statusCell = row.insertCell(5);
    const statusSpan = document.createElement('span');
    statusSpan.className = `status status-${(assignment.status || 'assigned').toLowerCase()}`;
    statusSpan.textContent = assignment.status || 'Assigned';
    statusCell.appendChild(statusSpan);
    
    const actionsCell = row.insertCell(6);
    actionsCell.innerHTML = `
        <button class="btn btn-outline btn-view">
            <i class="fas fa-eye"></i> View
        </button>
        <button class="btn btn-outline">
            <i class="fas fa-edit"></i>
        </button>
    `;
};

function addEmergencyContactToTable(contact) {
    const table = document.querySelector('#emergency-contacts-content table');
    const tbody = table.querySelector('tbody') || table.createTBody();
    
    const row = tbody.insertRow();
    row.setAttribute('data-id', contact.id);
    
    row.insertCell(0).textContent = contact.id;
    row.insertCell(1).textContent = contact.organization;
    row.insertCell(2).textContent = contact.contact_person;
    row.insertCell(4).textContent = contact.email || 'N/A';
    row.insertCell(5).textContent = contact.services;
    
    // Actions cell
    const actionsCell = row.insertCell(6);
    actionsCell.innerHTML = `
        <button class="btn btn-outline btn-view">
            <i class="fas fa-eye"></i> View
        </button>
        <button class="btn btn-outline">
            <i class="fas fa-edit"></i>
        </button>
    `;
}

// Add event delegation for view and edit buttons
document.querySelector('#users-table-body').addEventListener('click', function(e) {
    const target = e.target.closest('button');
    if (!target) return;

    const userId = target.closest('tr').getAttribute('data-id');
    
    if (target.classList.contains('btn-view')) {
        viewUserDetails(userId);
    } else if (target.classList.contains('btn-edit')) {
        editUser(userId);
    }
});

function viewUserDetails(userId) {
    fetch(`/admin/get_user_details/${userId}`)
        .then(response => response.json())
        .then(userData => {
            const modal = document.getElementById('view-details-modal');
            const title = document.getElementById('view-modal-title');
            const content = document.getElementById('view-modal-content');
            if (!modal || !title || !content) {
                alert('Modal elements not found');
                return;
            }
            title.textContent = 'User Details';
            content.innerHTML = `
                <div>
                    <p><strong>Name:</strong> ${userData.name}</p>
                    <p><strong>Email:</strong> ${userData.email}</p>
                    <p><strong>Role:</strong> ${userData.role}</p>
                    <p><strong>Address:</strong> ${userData.address || 'N/A'}</p>
                    <p><strong>Status:</strong> ${userData.status}</p>
                </div>
            `;
            modal.classList.add('active');
        })
        .catch(error => {
            alert('Error loading user details');
            console.error(error);
        });
}

function editUser(userId) {
    fetch(`/admin/get_user_details/${userId}`)
        .then(response => response.json())
        .then(userData => {
            const modal = document.getElementById('user-modal');
            const form = document.getElementById('user-form');
            
            // Populate form fields
            document.getElementById('user-name').value = userData.name || '';
            document.getElementById('user-email').value = userData.email || '';
            document.getElementById('user-role').value = userData.role || '';
            document.getElementById('user-status').value = userData.status || 'active';
            
            // Add user ID to form for update
            form.setAttribute('data-user-id', userId);
            
            // Change modal title and button text
            modal.querySelector('.modal-header h3').textContent = 'Edit User';
            modal.querySelector('.submit-user').textContent = 'Update User';
            
            modal.classList.add('active');
        })
        .catch(error => {
            console.error('Error fetching user details:', error);
            alert('Error loading user details');
        });
}



// Handle approve request button clicks
document.addEventListener('click', function(e) {
    const approveButton = e.target.closest('.approve-request');
    const verifyCompleteButton = e.target.closest('.verify-complete-request');

    if (approveButton) {
        const requestId = approveButton.dataset.id;
        if (confirm('Are you sure you want to approve this request?')) {
            fetch(`/admin/approve_help_request/${requestId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    alert('Request approved successfully!');
                    renderRequests(getActiveFilter()); // Refresh the table
                } else {
                    alert('Failed to approve request: ' + (data.error || 'Unknown error'));
                }
            })
            .catch(error => {
                console.error('Error approving request:', error);
                alert('Error approving request. Please try again.');
            });
        }
    } else if (verifyCompleteButton) {
        const requestId = verifyCompleteButton.dataset.id;
        if (confirm('Are you sure you want to verify and complete this request?')) {
            fetch(`/admin_verify_and_complete_request/${requestId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    alert('Request verified and completed successfully!');
                    renderRequests(getActiveFilter()); // Refresh the table
                } else {
                    alert('Failed to verify and complete request: ' + (data.message || 'Unknown error'));
                }
            })
            .catch(error => {
                console.error('Error verifying and completing request:', error);
                alert('Error verifying and completing request. Please try again.');
            });
        }
    }
});

// Add this function to handle volunteers and donors
function renderVolunteersDonors(filter = 'all') {
    const tableBody = document.querySelector('#volunteers-content table tbody');
    if (!tableBody) return;
    
    tableBody.innerHTML = '<tr><td colspan="7">Loading volunteers and donors...</td></tr>';

    fetch('/admin/get_volunteers_donors')
        .then(res => {
            if (!res.ok) throw new Error('Network response was not ok');
            return res.json();
        })
        .then(users => {
            // Filter users based on role
            const filtered = filter === 'all' 
                ? users 
                : users.filter(u => u.role.toLowerCase() === filter);
            
            tableBody.innerHTML = '';
            
            if (filtered.length === 0) {
                tableBody.innerHTML = '<tr><td colspan="7">No volunteers or donors found</td></tr>';
                return;
            }

            filtered.forEach(user => {
                const row = document.createElement('tr');
                row.setAttribute('data-id', user.id);
                row.innerHTML = `
                    <td>${user.id}</td>
                    <td>${user.name}</td>
                    <td><span class="badge ${getRoleBadgeClass(user.role)}">${user.role}</span></td>
                    <td>${user.address || 'N/A'}</td>
                    <td>${user.email}</td>
                    <td>${user.assigned_requests}</td>
                    <td>
                        <button class="btn btn-outline view-user" data-id="${user.id}">
                            <i class="fas fa-eye"></i> View
                        </button>
                    </td>
                `;
                tableBody.appendChild(row);
            });
        })
        .catch(err => {
            console.error('Error loading volunteers and donors:', err);
            tableBody.innerHTML = '<tr><td colspan="7">Error loading volunteers and donors</td></tr>';
        });
}

// ...existing render functions...
function renderNotifications(notifications) {
    const container = document.querySelector('.notifications-list');
    if (!container) return;

    if (!Array.isArray(notifications) || notifications.length === 0) {
        container.innerHTML = '<p class="no-data-message">No recent notifications</p>';
        return;
    }

    container.innerHTML = notifications.map(n => `
        <div class="notification-card">
            <span class="notification-time">${n.time ? n.time : ''}:</span>
            <span class="notification-message">${n.message || 'No message'}</span>
        </div>
        `).join('');
}

document.addEventListener('DOMContentLoaded', function() {
    renderNotifications(window.notifications || []);
});

// Add event listener for volunteers/donors section
document.querySelector('[data-content="volunteers"]').addEventListener('click', function() {
    if (document.getElementById('volunteers-content').style.display !== 'none') {
        // Set up tab click handlers
        document.querySelectorAll('#volunteers-content .tab').forEach(tab => {
            tab.addEventListener('click', function() {
                document.querySelectorAll('#volunteers-content .tab').forEach(t => {
                    t.classList.remove('active');
                });
                this.classList.add('active');
                const filter = this.textContent.toLowerCase();
                renderVolunteersDonors(filter);
            });
        });
        
        // Load initial data
        const activeTab = document.querySelector('#volunteers-content .tab.active');
        const filter = activeTab ? activeTab.textContent.toLowerCase() : 'all';
        renderVolunteersDonors(filter);
    }
});

// Add event delegation for volunteers/donors table
document.querySelector('#volunteers-content').addEventListener('click', function(e) {
    const target = e.target.closest('button');
    if (!target) return;

    const userId = target.closest('tr').getAttribute('data-id');
    
    if (target.classList.contains('view-user')) {
        viewUserDetails(userId);
    } else if (target.classList.contains('edit-user')) {
        editUser(userId);
    }
});

// Add event delegation for assignments table
document.querySelector('#assignments-content').addEventListener('click', function(e) {
    const target = e.target.closest('button');
    if (!target) return;

    const row = target.closest('tr');
    if (!row) {
        console.error('Could not find parent row for button');
        return;
    }

    const assignmentId = row.getAttribute('data-id');
    if (!assignmentId) {
        console.error('No assignment ID found in row');
        return;
    }
    
    if (target.classList.contains('btn-view')) {
        viewAssignmentDetails(assignmentId);
    }
});

// Add function to view assignment details
function viewAssignmentDetails(assignmentId) {
    if (!assignmentId) {
        console.error('No assignment ID provided');
        return;
    }

    const modal = document.getElementById('view-details-modal');
    const content = document.getElementById('view-modal-content');
    const title = document.getElementById('view-modal-title');
    
    if (!modal || !content || !title) {
        console.error('Required modal elements not found');
        return;
    }
    
    // Show loading state
    title.textContent = 'Loading Assignment Details...';
    content.innerHTML = '<p>Loading assignment details...</p>';
    modal.classList.add('active');

    fetch(`/admin/get_assignment_details/${assignmentId}`)
        .then(response => {
            if (!response.ok) {
                return response.json().then(data => {
                    throw new Error(data.error || `HTTP error! status: ${response.status}`);
                });
            }
            return response.json();
        })
        .then(assignmentData => {
            if (!assignmentData || assignmentData.error) {
                throw new Error(assignmentData.error || 'Failed to load assignment details');
            }
            
            title.textContent = 'Assignment Details';
            content.innerHTML = `
                <div class="detail-group">
                    <h4>Assignment Information</h4>
                    <p><strong>Assignment ID:</strong> ${assignmentData.id}</p>
                    <p><strong>Request Type:</strong> ${assignmentData.request_title}</p>
                    <p><strong>Location:</strong> ${assignmentData.location || 'N/A'}</p>
                    <p><strong>Urgency:</strong> ${assignmentData.urgency || 'N/A'}</p>
                    <p><strong>Assigned To:</strong> ${assignmentData.assignee_name}</p>
                    <p><strong>Role:</strong> <span class="badge ${getRoleBadgeClass(assignmentData.role)}">${assignmentData.role}</span></p>
                    <p><strong>Assigned By:</strong> ${assignmentData.assigned_by || 'System'}</p>
                    <p><strong>Assigned Date:</strong> ${assignmentData.assigned_date}</p>
                    <p><strong>Status:</strong> <span class="status status-${assignmentData.status.toLowerCase()}">${assignmentData.status}</span></p>
                </div>
                <div class="detail-group">
                    <h4>Notes</h4>
                    <p>${assignmentData.notes || 'No notes provided'}</p>
                </div>
            `;
        })
        .catch(error => {
            console.error('Error fetching assignment details:', error);
            content.innerHTML = `
                <div class="alert alert-danger">
                    <p>Error loading assignment details: ${error.message}</p>
                    <p>Please try again later.</p>
                </div>
            `;
        });
}

// Add this function after the existing code
function renderNotifications(notifications) {
    const notificationsContainer = document.querySelector('.notifications-list');
    if (!notificationsContainer) {
        console.error('Notifications container not found');
        return;
    }

    if (!Array.isArray(notifications) || notifications.length === 0) {
        notificationsContainer.innerHTML = '<p class="no-data-message">No recent notifications</p>';
        return;
    }

    notificationsContainer.innerHTML = notifications.map(notification => `
        <div class="notification-item ${notification.status === 'unread' ? 'unread' : ''}">
            <div class="notification-content">
                <p class="notification-message">${notification.message}</p>
                <p class="notification-meta">
                    <span class="notification-user">${notification.user_name}</span>
                    <span class="notification-time">${notification.time}</span>
                </p>
            </div>
        </div>
    `).join('');
}

// Add this to your DOMContentLoaded event listener
document.addEventListener('DOMContentLoaded', function() {
    // ... existing code ...

    // Initialize notifications if they exist in the template
    const notificationsData = window.notifications || [];
    renderNotifications(notificationsData);

    // ... rest of your existing code ...
});

// Function to update donation approval status
function updateDonationApproval(donationId, approvalStatus) {
    const notes = prompt('Enter any additional notes (optional):');
    
    fetch('/admin/update_donation_approval', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            donation_id: donationId,
            approval_status: approvalStatus,
            notes: notes || ''
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert(`Donation ${approvalStatus.toLowerCase()} successfully`);
            refreshDonations(); // Refresh the donations table
        } else {
            alert(data.message || 'Error updating donation approval status');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Error updating donation approval status');
    });
}

// Function to render donations table
function renderDonations(donations) {
    const tbody = document.querySelector('#donations-content table tbody');
    if (!tbody) return;
    
    tbody.innerHTML = donations.map(donation => `
        <tr data-id="${donation.D_id}">
            <td>${donation.D_id}</td>
            <td>${donation.donor_name}</td>
            <td><span class="donation-type">${donation.type}</span><br>${donation.amnt}</td>
            <td>${donation.time}</td>
            <td>${donation.R_id}</td>
            <td><span class="status status-${donation.status.toLowerCase()}">${donation.status}</span></td>
            <td><span class="approval approval-${donation.approval.toLowerCase()}">${donation.approval}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-outline btn-sm">
                        <i class="fas fa-eye"></i> View
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// Function to fetch donations
function fetchDonations() {
    fetch('/admin/get_donations')
        .then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(data => {
            if (data.success) {
                renderDonations(data.donations);
            } else {
                console.error('Failed to fetch donations:', data.message);
                const tbody = document.querySelector('#donations-content table tbody');
                if (tbody) {
                    tbody.innerHTML = '<tr><td colspan="8" class="error">Error loading donations data</td></tr>';
                }
            }
        })
        .catch(error => {
            console.error('Error fetching donations:', error);
            const tbody = document.querySelector('#donations-content table tbody');
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="8" class="error">Error loading donations data</td></tr>';
            }
        });
}

// Add event listener for donations tab
document.querySelector('a[href="#donations"]').addEventListener('click', function() {
    refreshDonations();
    document.querySelectorAll('#donations-content table tbody tr').forEach(row => {
        row.addEventListener('click', function() {
            const donationId = row.getAttribute('data-id');
            fetchAndDisplayDetails(donationId);
        });
    });
});

// Function to fetch and display volunteer availability
// Add this function to fetch and display volunteer availability
function fetchVolunteerAvailability() {
    fetch('/admin/get_volunteer_availability')
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                renderVolunteerAvailability(data.availability);
            } else {
                console.error('Failed to fetch volunteer availability:', data.message);
            }
        })
        .catch(error => {
            console.error('Error fetching volunteer availability:', error);
        });
}

function renderVolunteerAvailability(availability) {
    const container = document.querySelector('#volunteers-content .availability-section');
    if (!container) return;

    if (!availability || availability.length === 0) {
        container.innerHTML = '<p class="no-data-message">No volunteer availability data found.</p>';
        return;
    }

    const html = `
        <div class="card">
            <div class="card-header">
                <h3>Volunteer Availability</h3>
            </div>
            <div class="card-body">
                <table class="availability-table">
                    <thead>
                        <tr>
                            <th>Volunteer</th>
                            <th>Available Days</th>
                            <th>Time Range</th>
                            <th>Last Updated</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${availability.map(vol => `
                            <tr>
                                <td>${vol.volunteer_name}</td>
                                <td>${vol.days.join(', ')}</td>
                                <td>${vol.start_time} - ${vol.end_time}</td>
                                <td>${vol.last_updated}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;

    container.innerHTML = html;
}

// Add this to your existing DOMContentLoaded event listener
document.addEventListener('DOMContentLoaded', function() {
    // ... existing code ...

    // Add event listener for volunteers section
    document.querySelector('[data-content="volunteers"]').addEventListener('click', function() {
        if (document.getElementById('volunteers-content').style.display !== 'none') {
            fetchVolunteerAvailability();
        }
    });

    // ... rest of existing code ...
});

// Handle completion modal
document.addEventListener('click', function(e) {
    if (e.target.closest('.btn-mark-completed')) {
        const requestId = e.target.closest('.btn-mark-completed').dataset.id;
        const modal = document.getElementById('completionModal');
        const requestIdInput = document.getElementById('completionRequestId');
        
        console.log('Opening completion modal for request:', requestId);
        requestIdInput.value = requestId;
        modal.classList.add('active');
    }
});

// Handle completion form submission
document.getElementById('completionForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const requestId = document.getElementById('completionRequestId').value;
    const comment = document.getElementById('completionComment').value;
    
    if (!requestId || !comment) {
        alert('Please provide both request ID and completion details');
        return;
    }
    
    try {
        const response = await fetch('/admin/mark_completed', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                request_id: requestId,
                comment: comment
            })
        });
        
        const data = await response.json();
        console.log('Completion response:', data);
        
        if (data.success) {
            alert('Request marked as completed successfully!');
            refreshDashboard(); // Refresh the dashboard
        } else {
            alert('Failed to mark as completed: ' + (data.message || 'Unknown error'));
        }
    } catch (error) {
        console.error('Error submitting completion:', error);
        alert('An error occurred while submitting completion details.');
    }
    // Ensure the modal is closed regardless of success/failure, or handle as per UX requirements
    const modal = document.getElementById('completionModal');
    if (modal) {
        modal.classList.remove('active');
    }
    document.getElementById('completionForm').reset(); // Reset form
});

// Function to refresh dashboard data
function refreshDashboard() {
    fetch('/admindb')
        .then(response => response.text())
        .then(html => {
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, 'text/html');
            
            // Update requests table
            const newTableBody = doc.getElementById('request-table-body');
            if (newTableBody) {
                document.getElementById('request-table-body').innerHTML = newTableBody.innerHTML;
            }
            
            // Update notifications
            const newNotifications = doc.querySelector('.notifications-list');
            if (newNotifications) {
                document.querySelector('.notifications-list').innerHTML = newNotifications.innerHTML;
            }
        })
        .catch(error => console.error('Error refreshing dashboard:', error));
}

// Refresh dashboard every 30 seconds
setInterval(refreshDashboard, 30000);

    // Add User Modal Functionality
    document.getElementById('add-user-btn').addEventListener('click', function() {
        const modal = document.getElementById('user-modal');
        const form = document.getElementById('user-form');
        
        // Reset form and remove any existing user ID
        form.reset();
        form.removeAttribute('data-user-id');
        
        // Reset modal title and button text
        modal.querySelector('.modal-header h3').textContent = 'Add New User';
        modal.querySelector('.submit-user').textContent = 'Add User';
        
        // Show modal
        modal.classList.add('active');
    });

    // Close User Modal
    document.querySelector('.cancel-user').addEventListener('click', function() {
        const modal = document.getElementById('user-modal');
        const form = document.getElementById('user-form');
        
        // Reset form
        form.reset();
        form.removeAttribute('data-user-id');
        
        // Hide modal
        modal.classList.remove('active');
    });

    // Submit User Form
    document.querySelector('.submit-user').addEventListener('click', function() {
        const form = document.getElementById('user-form');
        if (form.checkValidity()) {
            const userId = form.getAttribute('data-user-id');
            const userData = {
                name: document.getElementById('user-name').value.trim(),
                email: document.getElementById('user-email').value.trim(),
                role: document.getElementById('user-role').value,
                status: document.getElementById('user-status').value
            };

            const url = userId ? `/admin/update_user/${userId}` : '/admin/create_user';
            const method = userId ? 'PUT' : 'POST';

            fetch(url, {
                method: method,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(userData)
            })
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                if (data.success) {
                    document.getElementById('user-modal').classList.remove('active');
                    form.reset();
                    form.removeAttribute('data-user-id');
                    renderUsers(); // Refresh the users table
                    alert(userId ? 'User updated successfully!' : 'User created successfully!');
                } else {
                    throw new Error(data.message || 'Error saving user');
                }
            })
            .catch(error => {
                console.error('Error saving user:', error);
                alert(error.message || 'Error saving user. Please try again.');
            });
        } else {
            form.reportValidity();
        }
    });
    document.querySelector('.submit-vd').addEventListener('click', async function() {
        const name = document.getElementById('vd-name').value.trim();
        const email = document.getElementById('vd-email').value.trim();
        const password = document.getElementById('vd-password').value.trim();
        const role = document.getElementById('vd-type').value;
        const address = ""; // Add address field if you have it

        if (!name || !email || !password || !role) {
            alert('Please fill in all required fields');
            return;
        }

        try {
            const response = await fetch('/admin/add_volunteer_donor', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password, role, address })
            });
            const result = await response.json();
            if (result.success) {
                alert('Volunteer/Donor added successfully!');
                document.getElementById('volunteer-donor-modal').classList.remove('active');
                document.getElementById('volunteer-donor-form').reset();
                renderVolunteersDonors(); // Refresh the table
            } else {
                alert(result.message || 'Failed to add volunteer/donor');
            }
        } catch (error) {
            alert('Error saving volunteer/donor. Please try again.');
            console.error(error);
        }
    });
function renderEmergencyContacts() {
    const tableBody = document.getElementById('emergency-contacts-table-body');
    if (!tableBody) return;
    tableBody.innerHTML = '<tr><td colspan="6">Loading...</td></tr>';

    fetch('/admin/get_emergency_contacts')
        .then(res => res.json())
        .then(data => {
            tableBody.innerHTML = '';
            if (!data.success || !Array.isArray(data.contacts) || data.contacts.length === 0) {
                tableBody.innerHTML = '<tr><td colspan="6">No emergency contacts found.</td></tr>';
                return;
            }
            data.contacts.forEach(contact => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${contact.C_id}</td>
                    <td>${contact.R_id || ''}</td>
                    <td>${contact.name}</td>
                    <td>${contact.contact}</td>
                    <td>${contact.loc}</td>
                    <td>
                        <button class="btn btn-outline btn-view" data-id="${contact.C_id}">
                            <i class="fas fa-eye"></i> View
                        </button>
                    </td>
                `;
                tableBody.appendChild(row);
            });
        })
        .catch(() => {
            tableBody.innerHTML = '<tr><td colspan="6">Error loading emergency contacts.</td></tr>';
        });
}
 const emergencySection = document.getElementById('emergency-contacts-content');
    if (emergencySection && emergencySection.style.display !== 'none') {
        renderEmergencyContacts();
    }

});

document.getElementById('emergency-contacts-content').addEventListener('click', function(e) {
    const btn = e.target.closest('.btn-view');
    if (!btn) return;
    const contactId = btn.getAttribute('data-id');
    if (!contactId) return;

    fetch(`/admin/get_emergency_contact_details/${contactId}`)
        .then(res => res.json())
        .then(data => {
            if (!data.success) {
                alert(data.message || 'Failed to load contact details');
                return;
            }
            const contact = data.contact;
            const modal = document.getElementById('view-details-modal');
            const title = document.getElementById('view-modal-title');
            const content = document.getElementById('view-modal-content');
            title.textContent = `Emergency Contact #${contact.C_id}`;
            content.innerHTML = `
                <div>
                    <p><strong>Name:</strong> ${contact.name}</p>
                    <p><strong>Contact:</strong> ${contact.contact}</p>
                    <p><strong>Location:</strong> ${contact.loc}</p>
                    <p><strong>Request ID:</strong> ${contact.R_id || 'N/A'}</p>
                </div>
            `;
            modal.classList.add('active');
        })
        .catch(() => {
            alert('Error loading contact details');
        });
});