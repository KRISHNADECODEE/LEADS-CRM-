// Main Application logic for Meta Ads Leads CRM
import { createClient } from '@insforge/sdk';

// Initialize InsForge Client from environment variables
const insforgeUrl = import.meta.env.VITE_INSFORGE_URL;
const insforgeAnonKey = import.meta.env.VITE_INSFORGE_ANON_KEY;

if (!insforgeUrl || !insforgeAnonKey) {
  console.error('InsForge environment variables VITE_INSFORGE_URL or VITE_INSFORGE_ANON_KEY are missing.');
  alert('Warning: InsForge database credentials are not configured in your .env.local file.');
}

const insforge = createClient({
  baseUrl: insforgeUrl,
  anonKey: insforgeAnonKey
});

// Initial default configuration for seeding if empty
const DEFAULT_CONFIG = {
  stages: [
    { id: 'stage-1', name: 'New Lead', color: '#3b82f6' },
    { id: 'stage-2', name: 'Contacted', color: '#8b5cf6' },
    { id: 'stage-3', name: 'Interested', color: '#10b981' },
    { id: 'stage-4', name: 'Not Interested', color: '#ef4444' },
    { id: 'stage-5', name: 'Closed (Won)', color: '#059669' },
    { id: 'stage-6', name: 'Lost', color: '#6b7280' }
  ],
  customFields: [
    { id: 'field-1', name: 'Timeline', type: 'text' },
    { id: 'field-2', name: 'Interested Area', type: 'text' }
  ],
  leads: [
    {
      id: 'lead-sample-1',
      name: 'Rahul Sharma',
      email: 'rahul.s@example.com',
      phone: '+91 98765 43210',
      location: 'Mumbai',
      campaign: 'Festival Discount Ad Set',
      platform: 'Facebook',
      status: 'stage-1',
      budget: 75000,
      dateCreated: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      nextFollowUp: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      notes: 'Interested in 2BHK flat. Requesting call back.',
      customFields: { 'Timeline': '1 month', 'Interested Area': 'Andheri West' },
      history: [
        { timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), type: 'system', note: 'Lead imported manually.' }
      ]
    },
    {
      id: 'lead-sample-2',
      name: 'Priya Patel',
      email: 'priya.p@example.com',
      phone: '+91 87654 32109',
      location: 'Delhi NCR',
      campaign: 'Instagram Leads Gen',
      platform: 'Instagram',
      status: 'stage-3',
      budget: 120000,
      dateCreated: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      nextFollowUp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), // overdue
      notes: 'Needs immediate follow-up. Budget flexible.',
      customFields: { 'Timeline': 'Immediate', 'Interested Area': 'Gurugram' },
      history: [
        { timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), type: 'system', note: 'Lead created.' },
        { timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), type: 'followup', note: 'Sent presentation via WhatsApp.' }
      ]
    },
    {
      id: 'lead-sample-3',
      name: 'Amit Verma',
      email: 'amit.v@example.com',
      phone: '+91 76543 21098',
      location: 'Bangalore',
      campaign: 'Festival Discount Ad Set',
      platform: 'Facebook',
      status: 'stage-5',
      budget: 250000,
      dateCreated: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
      nextFollowUp: null,
      notes: 'Closed deal. Paid booking amount.',
      customFields: { 'Timeline': 'Closed', 'Interested Area': 'Whitefield' },
      history: [
        { timestamp: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(), type: 'system', note: 'Lead created.' },
        { timestamp: new Date().toISOString(), type: 'system', note: 'Lead moved to Closed (Won).' }
      ]
    }
  ]
};

class CRMApp {
  constructor() {
    this.database = {
      leads: [],
      stages: [],
      customFields: []
    };
    this.currentView = 'dashboard';
    this.activeLeadForModal = null;
    this.isSaving = false;
    
    // Sort configurations for grid
    this.gridSortField = 'dateCreated';
    this.gridSortOrder = 'desc'; 
    
    this.start();
  }

  // Async bootstrapper
  async start() {
    await this.initDatabase();
    this.bindEvents();
    this.startClock();
    
    // Start notification monitoring
    window.notificationsManager.startMonitoring(() => this.database.leads);
    
    // Switch to default dashboard view
    this.switchView('dashboard');
  }

  // Load database from InsForge Postgres, seed if empty
  async initDatabase() {
    try {
      // Fetch stages
      const { data: stagesData, error: stagesError } = await insforge.database
        .from('stages')
        .select('*')
        .order('order_index', { ascending: true });

      if (stagesError) throw stagesError;

      // Seed database if empty
      if (!stagesData || stagesData.length === 0) {
        console.log('InsForge Database is empty. Seeding default configurations...');
        
        // 1. Seed stages
        const stagesToInsert = DEFAULT_CONFIG.stages.map((s, idx) => ({
          id: s.id,
          name: s.name,
          color: s.color,
          order_index: idx
        }));
        const { error: instStgErr } = await insforge.database.from('stages').insert(stagesToInsert);
        if (instStgErr) throw instStgErr;

        // 2. Seed custom fields
        const fieldsToInsert = DEFAULT_CONFIG.customFields.map(f => ({
          id: f.id,
          name: f.name,
          type: f.type
        }));
        const { error: instFldErr } = await insforge.database.from('custom_fields').insert(fieldsToInsert);
        if (instFldErr) throw instFldErr;

        // 3. Seed leads
        const leadsToInsert = DEFAULT_CONFIG.leads.map(l => ({
          id: l.id,
          name: l.name,
          email: l.email,
          phone: l.phone,
          location: l.location,
          campaign: l.campaign,
          platform: l.platform,
          status: l.status,
          budget: l.budget,
          notes: l.notes,
          next_follow_up: l.nextFollowUp,
          date_created: l.dateCreated,
          custom_fields: l.customFields
        }));
        const { error: instLdErr } = await insforge.database.from('leads').insert(leadsToInsert);
        if (instLdErr) throw instLdErr;

        // 4. Seed history logs
        const historyToInsert = [];
        DEFAULT_CONFIG.leads.forEach(l => {
          if (l.history) {
            l.history.forEach(h => {
              historyToInsert.push({
                id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
                lead_id: l.id,
                timestamp: h.timestamp,
                type: h.type,
                note: h.note
              });
            });
          }
        });
        if (historyToInsert.length > 0) {
          const { error: instHistErr } = await insforge.database.from('history_logs').insert(historyToInsert);
          if (instHistErr) throw instHistErr;
        }

        // Fetch stages again
        const { data: reStages } = await insforge.database
          .from('stages')
          .select('*')
          .order('order_index', { ascending: true });
        this.database.stages = reStages || [];
      } else {
        this.database.stages = stagesData;
      }

      // Fetch custom fields
      const { data: fieldsData } = await insforge.database.from('custom_fields').select('*');
      this.database.customFields = fieldsData || [];

      // Fetch leads
      const { data: leadsData } = await insforge.database.from('leads').select('*');

      // Map DB snake_case structure to client UI camelCase
      this.database.leads = (leadsData || []).map(l => ({
        id: l.id,
        name: l.name,
        email: l.email,
        phone: l.phone,
        location: l.location,
        campaign: l.campaign,
        platform: l.platform,
        status: l.status,
        budget: l.budget ? parseFloat(l.budget) : null,
        dateCreated: l.date_created,
        nextFollowUp: l.next_follow_up,
        notes: l.notes,
        customFields: l.custom_fields || {}
      }));

      // Fetch WhatsApp templates
      try {
        const { data: templatesData, error: templatesError } = await insforge.database
          .from('whatsapp_templates')
          .select('*');
        if (templatesError) throw templatesError;
        this.database.whatsappTemplates = templatesData || [];
      } catch (err) {
        console.warn('Postgres whatsapp_templates table not available, using local storage fallback:', err.message);
        const localTemplates = localStorage.getItem('crm_whatsapp_templates');
        if (localTemplates) {
          this.database.whatsappTemplates = JSON.parse(localTemplates);
        } else {
          // Seed default templates locally
          this.database.whatsappTemplates = [
            { id: 'wt-1', name: 'Greeting Template', template_text: 'Hello {Name}, thank you for your interest in our {Campaign} campaign. We will get in touch with you shortly.' },
            { id: 'wt-2', name: 'Follow-up Check-in', template_text: 'Hi {Name}, just following up on our previous discussion. Let us know when is a good time to connect.' }
          ];
          localStorage.setItem('crm_whatsapp_templates', JSON.stringify(this.database.whatsappTemplates));
        }
      }

    } catch (e) {
      console.error('Failed to sync database state with InsForge:', e);
    }
  }

  // Visual clock widget in header
  startClock() {
    const clockTimeEl = document.getElementById('topbar-clock-time');
    if (!clockTimeEl) return;
    
    const updateTime = () => {
      const now = new Date();
      clockTimeEl.textContent = `${now.toLocaleDateString()} \u2022 ${now.toLocaleTimeString(undefined, {hour: '2-digit', minute:'2-digit'})}`;
    };
    updateTime();
    setInterval(updateTime, 1000);
  }

  // Bind navbar and actions
  bindEvents() {
    // Navigation Links click routing
    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const view = link.getAttribute('data-view');
        this.switchView(view);
      });
    });

    // Quick Add Lead Modal Triggers
    document.querySelectorAll('.trigger-add-lead').forEach(btn => {
      btn.addEventListener('click', () => {
        this.openLeadFormModal();
      });
    });

    // Modal close triggers
    document.querySelectorAll('.btn-modal-close').forEach(btn => {
      btn.addEventListener('click', () => {
        this.closeAllModals();
      });
    });

    // Lead Form Submit
    const leadForm = document.getElementById('lead-edit-form');
    if (leadForm) {
      leadForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveLeadForm();
      });
    }

    // Follow-up quick action form
    const logFollowupForm = document.getElementById('log-followup-form');
    if (logFollowupForm) {
      logFollowupForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveFollowupLog();
      });
    }

    // Grid filters and search event listeners
    const searchInput = document.getElementById('grid-search');
    if (searchInput) {
      searchInput.addEventListener('input', () => this.renderGrid());
    }

    const filterStatus = document.getElementById('grid-filter-status');
    if (filterStatus) {
      filterStatus.addEventListener('change', () => this.renderGrid());
    }

    const filterPlatform = document.getElementById('grid-filter-platform');
    if (filterPlatform) {
      filterPlatform.addEventListener('change', () => this.renderGrid());
    }

    const filterLocation = document.getElementById('grid-filter-location');
    if (filterLocation) {
      filterLocation.addEventListener('change', () => this.renderGrid());
    }

    // Stage settings Form submit
    const stageForm = document.getElementById('settings-add-stage-form');
    if (stageForm) {
      stageForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.addPipelineStage();
      });
    }

    // Custom field settings Form submit
    const fieldForm = document.getElementById('settings-add-field-form');
    if (fieldForm) {
      fieldForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.addCustomField();
      });
    }

    // WhatsApp Send Form Submit (Send & Log)
    const whatsappForm = document.getElementById('whatsapp-send-form');
    if (whatsappForm) {
      whatsappForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.triggerWhatsAppMessage(true);
      });
    }

    // WhatsApp Send Only Button
    const whatsappSendOnlyBtn = document.getElementById('whatsapp-send-only-btn');
    if (whatsappSendOnlyBtn) {
      whatsappSendOnlyBtn.addEventListener('click', () => {
        this.triggerWhatsAppMessage(false);
      });
    }

    // WhatsApp Template Selection Change
    const whatsappTemplateSelect = document.getElementById('whatsapp-template-select');
    if (whatsappTemplateSelect) {
      whatsappTemplateSelect.addEventListener('change', () => {
        this.updateWhatsAppMessagePreview();
      });
    }

    // WhatsApp settings Template Add Form submit
    const whatsappTemplateForm = document.getElementById('settings-add-whatsapp-template-form');
    if (whatsappTemplateForm) {
      whatsappTemplateForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.addWhatsappTemplate();
      });
    }

    // Trigger Notification Permission Solicitor on first click anywhere on document
    document.addEventListener('click', () => {
      if ('Notification' in window && Notification.permission === 'default') {
        window.notificationsManager.requestPermission();
      }
    }, { once: true });

    // Listen to custom follow-up notifications triggered by backgrounds
    window.addEventListener('crm-followup-trigger', (e) => {
      this.refreshCurrentView();
    });
  }

  // Tab View Routing switcher
  switchView(viewName) {
    this.currentView = viewName;
    
    // Update Sidebar Navigation state
    document.querySelectorAll('.nav-link').forEach(link => {
      if (link.getAttribute('data-view') === viewName) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    // Update active content panels
    document.querySelectorAll('.content-panel').forEach(panel => {
      if (panel.id === `${viewName}-panel`) {
        panel.classList.add('active');
      } else {
        panel.classList.remove('active');
      }
    });

    // Title update
    const viewTitles = {
      'dashboard': 'Control Center',
      'board': 'Pipeline Board',
      'grid': 'Lead Directory',
      'settings': 'CRM Settings'
    };
    const titleEl = document.getElementById('topbar-page-title');
    if (titleEl) titleEl.innerText = viewTitles[viewName] || 'CRM';

    // Trigger View Renderers
    this.refreshCurrentView();
  }

  refreshCurrentView() {
    if (this.currentView === 'dashboard') {
      this.renderDashboard();
    } else if (this.currentView === 'board') {
      this.renderBoard();
    } else if (this.currentView === 'grid') {
      this.renderGridFilters();
      this.renderGrid();
    } else if (this.currentView === 'settings') {
      this.renderSettings();
    }
    
    if (window.lucide) window.lucide.createIcons();
  }

  /* VIEW 1: DASHBOARD RENDER */
  renderDashboard() {
    const leads = this.database.leads;
    const stages = this.database.stages;

    // Metrics calculations
    const totalLeads = leads.length;
    
    // Find Stage ID for Converted/Won
    const closedStage = stages.find(s => s.name.toLowerCase().includes('closed') || s.name.toLowerCase().includes('won'));
    const convertedLeads = closedStage ? leads.filter(l => l.status === closedStage.id).length : 0;
    const conversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;

    // Calculate total value/budget
    const totalValue = leads.reduce((acc, l) => acc + (parseFloat(l.budget) || 0), 0);

    // Calculate follow-ups status
    const now = new Date();
    let overdueCount = 0;
    let todayCount = 0;
    
    leads.forEach(l => {
      if (l.nextFollowUp) {
        const fDate = new Date(l.nextFollowUp);
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const endOfToday = new Date();
        endOfToday.setHours(23, 59, 59, 999);

        if (fDate < now) {
          overdueCount++;
        } else if (fDate >= startOfToday && fDate <= endOfToday) {
          todayCount++;
        }
      }
    });

    // Populate dashboard metric values
    document.getElementById('kpi-total-leads').innerText = totalLeads;
    document.getElementById('kpi-conversion-rate').innerText = `${conversionRate}%`;
    document.getElementById('kpi-total-value').innerText = `₹${totalValue.toLocaleString('en-IN')}`;
    document.getElementById('kpi-overdue-followups').innerText = overdueCount;

    // Load Charts
    window.crmCharts.renderFunnel('chart-pipeline-funnel', leads, stages);
    window.crmCharts.renderCampaignValue('chart-campaign-performance', leads);
    window.crmCharts.renderLeadTrend('chart-lead-volume', leads);

    // Render Followups alert widgets list
    this.renderFollowupsWidget(leads);
  }

  // Populate Dashboard Follow-ups tasks pane
  renderFollowupsWidget(leads) {
    const listEl = document.getElementById('dashboard-followups-list');
    if (!listEl) return;

    // Filter leads that have follow-ups, sort closest first
    const followUpLeads = leads
      .filter(l => l.nextFollowUp)
      .map(l => {
        const time = new Date(l.nextFollowUp);
        const now = new Date();
        let status = 'upcoming';
        
        const startOfToday = new Date();
        startOfToday.setHours(0,0,0,0);
        const endOfToday = new Date();
        endOfToday.setHours(23,59,59,999);

        if (time < now) {
          status = 'overdue';
        } else if (time >= startOfToday && time <= endOfToday) {
          status = 'today';
        }
        
        return { lead: l, time, status };
      })
      .sort((a, b) => a.time - b.time);

    if (followUpLeads.length === 0) {
      listEl.innerHTML = `
        <div style="text-align: center; padding: 2rem; color: var(--text-secondary); font-size: 0.85rem;">
          <p>🎉 All caught up! No scheduled follow-ups.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = followUpLeads.map(item => {
      const displayTime = item.time.toLocaleDateString() + ' ' + item.time.toLocaleTimeString(undefined, {hour: '2-digit', minute:'2-digit'});
      const badgeText = item.status === 'overdue' ? 'Overdue' : (item.status === 'today' ? 'Today' : 'Upcoming');
      
      return `
        <div class="followup-item ${item.status}" onclick="app.openFollowupLogModal('${item.lead.id}')" style="cursor:pointer;">
          <div class="followup-item-header">
            <span class="followup-lead-name">${item.lead.name}</span>
            <span class="followup-badge ${item.status}">${badgeText}</span>
          </div>
          <div class="followup-detail">
            <i data-lucide="phone" style="width: 12px; height: 12px;"></i> ${item.lead.phone || 'No phone'}
          </div>
          <div class="followup-detail" style="margin-top: 2px;">
            <i data-lucide="calendar" style="width: 12px; height: 12px;"></i> ${displayTime}
          </div>
          ${item.lead.notes ? `<div class="followup-note">${item.lead.notes}</div>` : ''}
        </div>
      `;
    }).join('');
  }

  /* VIEW 2: KANBAN BOARD RENDER */
  renderBoard() {
    const boardContainer = document.getElementById('board-container');
    if (!boardContainer) return;
    boardContainer.innerHTML = '';

    const leads = this.database.leads;
    const stages = this.database.stages;

    stages.forEach(stage => {
      const stageLeads = leads.filter(l => l.status === stage.id);

      // Create column DOM elements
      const colEl = document.createElement('div');
      colEl.className = 'board-column';
      colEl.setAttribute('data-stage-id', stage.id);
      
      // HTML drag hover handlers
      colEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        colEl.style.backgroundColor = '#e2e8f0';
      });

      colEl.addEventListener('dragleave', () => {
        colEl.style.backgroundColor = '#f1f5f9';
      });

      colEl.addEventListener('drop', (e) => {
        e.preventDefault();
        colEl.style.backgroundColor = '#f1f5f9';
        const leadId = e.dataTransfer.getData('text/plain');
        this.moveLeadStatus(leadId, stage.id);
      });

      colEl.innerHTML = `
        <div class="board-column-header">
          <div class="board-column-title">
            <span class="board-column-dot" style="background-color: ${stage.color};"></span>
            ${stage.name}
          </div>
          <span class="board-column-count">${stageLeads.length}</span>
        </div>
        <div class="board-cards-list" id="col-list-${stage.id}"></div>
      `;

      boardContainer.appendChild(colEl);

      const listContainer = document.getElementById(`col-list-${stage.id}`);
      if (stageLeads.length === 0) {
        listContainer.innerHTML = `
          <div style="text-align: center; padding: 2rem 1rem; border: 2px dashed #e2e8f0; border-radius: var(--radius-lg); color: var(--text-muted); font-size: 0.8rem; height:100%;">
            Drop leads here
          </div>
        `;
        return;
      }

      stageLeads.forEach(lead => {
        const cardEl = document.createElement('div');
        cardEl.className = 'lead-card';
        cardEl.setAttribute('draggable', 'true');
        
        cardEl.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', lead.id);
          cardEl.style.opacity = '0.5';
        });

        cardEl.addEventListener('dragend', () => {
          cardEl.style.opacity = '1';
        });

        cardEl.addEventListener('click', (e) => {
          if (e.target.closest('.btn-icon') || e.target.closest('.lead-card-footer')) return;
          this.openLeadFormModal(lead.id);
        });

        const overdueClass = (lead.nextFollowUp && new Date(lead.nextFollowUp) < new Date()) ? 'color: #ef4444; font-weight:600;' : '';

        cardEl.innerHTML = `
          <div class="lead-card-header">
            <div class="lead-card-name">${lead.name}</div>
            <div class="action-menu">
              <button class="btn-icon whatsapp-btn" onclick="app.openWhatsappModal('${lead.id}')" title="WhatsApp Follow-up">
                <i data-lucide="message-square" style="width: 14px; height: 14px;"></i>
              </button>
              <button class="btn-icon" onclick="app.openFollowupLogModal('${lead.id}')" title="Log Follow-up">
                <i data-lucide="check-square" style="width: 14px; height: 14px;"></i>
              </button>
              <button class="btn-icon" onclick="app.openLeadFormModal('${lead.id}')" title="Edit Lead">
                <i data-lucide="edit" style="width: 14px; height: 14px;"></i>
              </button>
            </div>
          </div>
          
          <div class="lead-card-meta">
            ${lead.phone ? `
              <div class="lead-card-info-item">
                <i data-lucide="phone" style="width: 12px; height: 12px;"></i>
                <span>${lead.phone}</span>
              </div>
            ` : ''}
            ${lead.location ? `
              <div class="lead-card-info-item">
                <i data-lucide="map-pin" style="width: 12px; height: 12px;"></i>
                <span>${lead.location}</span>
              </div>
            ` : ''}
            ${lead.nextFollowUp ? `
              <div class="lead-card-info-item" style="${overdueClass}">
                <i data-lucide="calendar" style="width: 12px; height: 12px;"></i>
                <span>FU: ${new Date(lead.nextFollowUp).toLocaleDateString()}</span>
              </div>
            ` : ''}
          </div>
          
          <div class="lead-card-footer">
            <span class="lead-card-campaign" title="${lead.campaign || 'N/A'}">${lead.campaign || 'N/A'}</span>
            <span class="lead-card-value">${lead.budget ? '₹' + parseFloat(lead.budget).toLocaleString('en-IN') : '-'}</span>
          </div>
        `;
        listContainer.appendChild(cardEl);
      });
    });
  }

  // Update lead status state in InsForge
  async moveLeadStatus(leadId, targetStageId) {
    const lead = this.database.leads.find(l => l.id === leadId);
    if (!lead) return;

    if (lead.status !== targetStageId) {
      if (this.isSaving) return;
      this.isSaving = true;

      try {
        const oldStage = this.database.stages.find(s => s.id === lead.status);
        const newStage = this.database.stages.find(s => s.id === targetStageId);
        
        const { error: updErr } = await insforge.database
          .from('leads')
          .update({ status: targetStageId })
          .eq('id', leadId);

        if (updErr) throw updErr;

        // Log movement to history
        const logEntry = {
          id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
          lead_id: leadId,
          timestamp: new Date().toISOString(),
          type: 'system',
          note: `Moved from ${oldStage ? oldStage.name : 'Unknown'} to ${newStage ? newStage.name : 'Unknown'}.`
        };

        await insforge.database.from('history_logs').insert([logEntry]);
        
        await this.initDatabase();
        this.refreshCurrentView();
      } catch (e) {
        console.error(e);
        alert('Failed to update lead status: ' + e.message);
      } finally {
        this.isSaving = false;
      }
    }
  }

  /* VIEW 3: LEAD DIRECTORY TABLE GRID RENDER */
  renderGridFilters() {
    const filterLoc = document.getElementById('grid-filter-location');
    if (!filterLoc) return;

    const currentSelection = filterLoc.value;
    const locations = new Set();
    this.database.leads.forEach(l => {
      if (l.location && l.location.trim()) {
        locations.add(l.location.trim());
      }
    });

    let optionsHtml = '<option value="all">All Locations</option>';
    Array.from(locations).sort().forEach(loc => {
      optionsHtml += `<option value="${loc}" ${currentSelection === loc ? 'selected' : ''}>${loc}</option>`;
    });

    filterLoc.innerHTML = optionsHtml;

    const filterStatus = document.getElementById('grid-filter-status');
    if (filterStatus) {
      const currentStatusSelect = filterStatus.value;
      let statusHtml = '<option value="all">All Statuses</option>';
      this.database.stages.forEach(s => {
        statusHtml += `<option value="${s.id}" ${currentStatusSelect === s.id ? 'selected' : ''}>${s.name}</option>`;
      });
      filterStatus.innerHTML = statusHtml;
    }
  }

  renderGrid() {
    const tbody = document.getElementById('leads-grid-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const query = document.getElementById('grid-search').value.toLowerCase().trim();
    const statusFilter = document.getElementById('grid-filter-status').value;
    const platformFilter = document.getElementById('grid-filter-platform').value;
    const locationFilter = document.getElementById('grid-filter-location').value;

    let filteredLeads = this.database.leads.filter(lead => {
      const textMatch = !query || 
        lead.name.toLowerCase().includes(query) ||
        (lead.email && lead.email.toLowerCase().includes(query)) ||
        (lead.phone && lead.phone.toLowerCase().includes(query)) ||
        (lead.campaign && lead.campaign.toLowerCase().includes(query)) ||
        (lead.notes && lead.notes.toLowerCase().includes(query));

      const statusMatch = statusFilter === 'all' || lead.status === statusFilter;
      const platformMatch = platformFilter === 'all' || lead.platform === platformFilter;
      const locationMatch = locationFilter === 'all' || lead.location === locationFilter;

      return textMatch && statusMatch && platformMatch && locationMatch;
    });

    filteredLeads.sort((a, b) => {
      let valA = a[this.gridSortField];
      let valB = b[this.gridSortField];

      if (valA === undefined || valA === null) valA = '';
      if (valB === undefined || valB === null) valB = '';

      if (typeof valA === 'string') {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }

      if (valA < valB) return this.gridSortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return this.gridSortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    if (filteredLeads.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8">
            <div class="empty-state">
              <div class="empty-state-icon">🔍</div>
              <div class="empty-state-title">No leads found</div>
              <div class="empty-state-text">Try adjusting your filters or search keywords.</div>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filteredLeads.map(lead => {
      const stage = this.database.stages.find(s => s.id === lead.status) || { name: 'Unknown', color: '#6b7280' };
      const createdDate = new Date(lead.dateCreated).toLocaleDateString();
      const followUpDate = lead.nextFollowUp ? new Date(lead.nextFollowUp).toLocaleDateString() : '-';

      let platClass = 'platform-oth';
      if (lead.platform === 'Facebook') platClass = 'platform-fb';
      else if (lead.platform === 'Instagram') platClass = 'platform-ig';
      else if (lead.platform === 'Messenger') platClass = 'platform-msg';

      return `
        <tr>
          <td style="font-weight: 600;">${lead.name}</td>
          <td>
            <div style="font-size: 0.8rem; color: var(--text-secondary);">${lead.phone || '-'}</div>
            <div style="font-size: 0.75rem; color: var(--text-muted);">${lead.email || ''}</div>
          </td>
          <td>
            <span class="table-badge ${platClass}">${lead.platform || 'Other'}</span>
            <div style="font-size: 0.75rem; color: var(--text-muted); margin-top:2px;">${lead.campaign || '-'}</div>
          </td>
          <td>${lead.location || '-'}</td>
          <td>
            <span class="table-badge" style="background-color: ${stage.color}15; color: ${stage.color}; border: 1px solid ${stage.color}30;">
              ${stage.name}
            </span>
          </td>
          <td>${lead.budget ? '₹' + parseFloat(lead.budget).toLocaleString('en-IN') : '-'}</td>
          <td>
            <div style="font-size: 0.8rem;">${createdDate}</div>
            <div style="font-size: 0.75rem; color: var(--text-muted);">FU: ${followUpDate}</div>
          </td>
          <td>
            <div class="action-menu">
              <button class="btn-icon whatsapp-btn" onclick="app.openWhatsappModal('${lead.id}')" title="WhatsApp Follow-up">
                <i data-lucide="message-square" style="width: 14px; height: 14px;"></i>
              </button>
              <button class="btn-icon" onclick="app.openFollowupLogModal('${lead.id}')" title="Log Follow-up Interaction">
                <i data-lucide="check-square" style="width: 14px; height: 14px;"></i>
              </button>
              <button class="btn-icon" onclick="app.openLeadFormModal('${lead.id}')" title="Edit details">
                <i data-lucide="edit" style="width: 14px; height: 14px;"></i>
              </button>
              <button class="btn-icon danger" onclick="app.deleteLead('${lead.id}')" title="Delete lead">
                <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    if (window.lucide) window.lucide.createIcons();
  }

  sortGrid(field) {
    if (this.gridSortField === field) {
      this.gridSortOrder = this.gridSortOrder === 'asc' ? 'desc' : 'asc';
    } else {
      this.gridSortField = field;
      this.gridSortOrder = 'asc';
    }
    this.renderGrid();
  }

  /* LEAD MODAL FORMS: CREATE AND EDIT */
  openLeadFormModal(leadId = null) {
    const modal = document.getElementById('lead-edit-modal');
    const form = document.getElementById('lead-edit-form');
    const titleEl = document.getElementById('lead-modal-title');
    if (!modal || !form) return;

    form.reset();
    
    const formStatusSelect = document.getElementById('lead-form-status');
    if (formStatusSelect) {
      formStatusSelect.innerHTML = this.database.stages.map(s => `
        <option value="${s.id}">${s.name}</option>
      `).join('');
    }

    this.renderFormCustomFieldsContainer(leadId);

    if (leadId) {
      this.activeLeadForModal = leadId;
      const lead = this.database.leads.find(l => l.id === leadId);
      if (!lead) return;

      titleEl.innerText = 'Edit Lead Details';
      
      document.getElementById('lead-form-name').value = lead.name || '';
      document.getElementById('lead-form-email').value = lead.email || '';
      document.getElementById('lead-form-phone').value = lead.phone || '';
      document.getElementById('lead-form-location').value = lead.location || '';
      document.getElementById('lead-form-campaign').value = lead.campaign || '';
      document.getElementById('lead-form-platform').value = lead.platform || 'Facebook';
      document.getElementById('lead-form-status').value = lead.status || 'stage-1';
      document.getElementById('lead-form-budget').value = lead.budget || '';
      document.getElementById('lead-form-notes').value = lead.notes || '';
      
      if (lead.nextFollowUp) {
        document.getElementById('lead-form-followup').value = lead.nextFollowUp.slice(0, 16);
      } else {
        document.getElementById('lead-form-followup').value = '';
      }

      this.database.customFields.forEach(field => {
        const input = document.getElementById(`custom-field-input-${field.id}`);
        if (input && lead.customFields && lead.customFields[field.name]) {
          input.value = lead.customFields[field.name];
        }
      });

      document.getElementById('lead-modal-history-section').style.display = 'block';
      this.renderModalHistoryList(lead.id);
    } else {
      this.activeLeadForModal = null;
      titleEl.innerText = 'Add New Lead';
      document.getElementById('lead-modal-history-section').style.display = 'none';
      document.getElementById('lead-form-followup').value = '';
    }

    modal.classList.add('active');
  }

  renderFormCustomFieldsContainer(leadId) {
    const container = document.getElementById('lead-form-custom-fields-container');
    if (!container) return;

    if (this.database.customFields.length === 0) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = `
      <div style="grid-column: span 2; margin-top: 0.5rem; border-top: 1px dashed var(--border-color); padding-top: 0.75rem;">
        <h4 style="font-size: 0.8rem; font-weight: 600; color: var(--text-secondary); margin-bottom: 0.5rem;">Custom Information Fields</h4>
      </div>
    ` + this.database.customFields.map(field => `
      <div class="form-group">
        <label class="form-label" for="custom-field-input-${field.id}">${field.name}</label>
        <input class="form-input" type="text" id="custom-field-input-${field.id}" placeholder="Enter ${field.name.toLowerCase()}">
      </div>
    `).join('');
  }

  async renderModalHistoryList(leadId) {
    const container = document.getElementById('lead-modal-history-list');
    if (!container) return;

    container.innerHTML = '<div style="font-size:0.8rem; color:var(--text-muted);">Loading activity...</div>';

    try {
      const { data: historyData, error } = await insforge.database
        .from('history_logs')
        .select('*')
        .eq('lead_id', leadId)
        .order('timestamp', { ascending: false });

      if (error) throw error;

      if (!historyData || historyData.length === 0) {
        container.innerHTML = '<div style="font-size:0.8rem; color:var(--text-muted);">No activity recorded.</div>';
        return;
      }

      container.innerHTML = historyData.map(log => `
        <div class="history-item">
          <div class="history-item-meta">
            <span>${log.type === 'system' ? '\u2699\ufe0f System' : '\ud83d\udcac Interaction'}</span>
            <span>${new Date(log.timestamp).toLocaleString()}</span>
          </div>
          <div class="history-item-content">${log.note}</div>
        </div>
      `).join('');
    } catch (e) {
      console.error(e);
      container.innerHTML = '<div style="font-size:0.8rem; color:var(--text-danger);">Failed to load activity log.</div>';
    }
  }

  // Save the lead form data to InsForge
  async saveLeadForm() {
    const name = document.getElementById('lead-form-name').value.trim();
    if (!name) {
      alert('Lead Name is required!');
      return;
    }

    if (this.isSaving) return;
    this.isSaving = true;

    const saveBtn = document.getElementById('lead-form-save-btn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerText = 'Saving...';
    }

    const email = document.getElementById('lead-form-email').value.trim();
    const phone = document.getElementById('lead-form-phone').value.trim();
    const location = document.getElementById('lead-form-location').value.trim();
    const campaign = document.getElementById('lead-form-campaign').value.trim();
    const platform = document.getElementById('lead-form-platform').value;
    const status = document.getElementById('lead-form-status').value;
    const budgetVal = document.getElementById('lead-form-budget').value;
    const budget = budgetVal ? parseFloat(budgetVal) : null;
    const notes = document.getElementById('lead-form-notes').value.trim();
    const followupVal = document.getElementById('lead-form-followup').value;
    const nextFollowUp = followupVal ? new Date(followupVal).toISOString() : null;

    const customFieldsObj = {};
    this.database.customFields.forEach(field => {
      const input = document.getElementById(`custom-field-input-${field.id}`);
      if (input) {
        customFieldsObj[field.name] = input.value.trim();
      }
    });

    try {
      if (this.activeLeadForModal) {
        // EDIT MODE UPDATE
        const lead = this.database.leads.find(l => l.id === this.activeLeadForModal);
        if (!lead) return;

        const historyLogs = [];

        if (lead.status !== status) {
          const oldStage = this.database.stages.find(s => s.id === lead.status);
          const newStage = this.database.stages.find(s => s.id === status);
          historyLogs.push({
            id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
            lead_id: lead.id,
            timestamp: new Date().toISOString(),
            type: 'system',
            note: `Status changed from "${oldStage ? oldStage.name : 'Unknown'}" to "${newStage ? newStage.name : 'Unknown'}" via Edit.`
          });
        }

        if (lead.nextFollowUp !== nextFollowUp) {
          historyLogs.push({
            id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
            lead_id: lead.id,
            timestamp: new Date().toISOString(),
            type: 'system',
            note: nextFollowUp ? `Follow-up scheduled for ${new Date(nextFollowUp).toLocaleString()}.` : 'Follow-up date cleared.'
          });
        }

        const { error: updErr } = await insforge.database
          .from('leads')
          .update({
            name,
            email,
            phone,
            location,
            campaign,
            platform,
            status,
            budget,
            notes,
            next_follow_up: nextFollowUp,
            custom_fields: customFieldsObj
          })
          .eq('id', lead.id);

        if (updErr) throw updErr;

        if (historyLogs.length > 0) {
          await insforge.database.from('history_logs').insert(historyLogs);
        }
      } else {
        // CREATE MODE INSERT
        const newLeadId = 'lead-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
        const newLead = {
          id: newLeadId,
          name,
          email,
          phone,
          location,
          campaign,
          platform,
          status,
          budget,
          notes,
          next_follow_up: nextFollowUp,
          date_created: new Date().toISOString(),
          custom_fields: customFieldsObj
        };

        const { error: insErr } = await insforge.database
          .from('leads')
          .insert([newLead]);

        if (insErr) throw insErr;

        const historyLogs = [
          {
            id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
            lead_id: newLeadId,
            timestamp: new Date().toISOString(),
            type: 'system',
            note: 'Lead created manually.'
          }
        ];

        if (nextFollowUp) {
          historyLogs.push({
            id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
            lead_id: newLeadId,
            timestamp: new Date().toISOString(),
            type: 'system',
            note: `Follow-up scheduled for ${new Date(nextFollowUp).toLocaleString()}.`
          });
        }

        await insforge.database.from('history_logs').insert(historyLogs);
      }

      this.closeAllModals();

      await this.initDatabase();
      this.refreshCurrentView();

    } catch (e) {
      console.error(e);
      alert('Error saving lead: ' + e.message);
    } finally {
      this.isSaving = false;
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerText = 'Save Lead';
      }
    }
  }

  // Delete lead record from InsForge
  async deleteLead(leadId) {
    const lead = this.database.leads.find(l => l.id === leadId);
    if (!lead) return;

    if (this.isSaving) return;
    this.isSaving = true;

    try {
      if (confirm(`Are you sure you want to permanently delete lead: "${lead.name}"?`)) {
        const { error } = await insforge.database
          .from('leads')
          .delete()
          .eq('id', leadId);

        if (error) throw error;

        await this.initDatabase();
        this.refreshCurrentView();
      }
    } catch (e) {
      console.error(e);
      alert('Failed to delete lead: ' + e.message);
    } finally {
      setTimeout(() => {
        this.isSaving = false;
      }, 300);
    }
  }

  /* FOLLOW-UP INTERACTION LOGGER MODAL */
  openFollowupLogModal(leadId) {
    const lead = this.database.leads.find(l => l.id === leadId);
    if (!lead) return;

    this.activeLeadForModal = leadId;

    const modal = document.getElementById('log-followup-modal');
    if (!modal) return;

    document.getElementById('log-followup-lead-name').innerText = lead.name;
    document.getElementById('log-followup-notes').value = '';
    
    const followStatus = document.getElementById('log-followup-status');
    if (followStatus) {
      followStatus.innerHTML = this.database.stages.map(s => `
        <option value="${s.id}" ${lead.status === s.id ? 'selected' : ''}>${s.name}</option>
      `).join('');
    }

    const nextDateField = document.getElementById('log-followup-next-date');
    if (nextDateField) {
      nextDateField.value = lead.nextFollowUp ? lead.nextFollowUp.slice(0, 16) : '';
    }

    modal.classList.add('active');
  }

  // Save the follow-up log interaction notes to InsForge
  async saveFollowupLog() {
    const lead = this.database.leads.find(l => l.id === this.activeLeadForModal);
    if (!lead) return;

    const noteText = document.getElementById('log-followup-notes').value.trim();
    const status = document.getElementById('log-followup-status').value;
    const nextDateVal = document.getElementById('log-followup-next-date').value;
    const nextFollowUp = nextDateVal ? new Date(nextDateVal).toISOString() : null;

    if (!noteText) {
      alert('Please enter some follow-up notes/outcome details!');
      return;
    }

    if (this.isSaving) return;
    this.isSaving = true;

    const saveBtn = document.getElementById('log-followup-submit-btn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerText = 'Logging...';
    }

    try {
      const historyLogs = [
        {
          id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
          lead_id: lead.id,
          timestamp: new Date().toISOString(),
          type: 'followup',
          note: noteText
        }
      ];

      if (lead.status !== status) {
        const oldStage = this.database.stages.find(s => s.id === lead.status);
        const newStage = this.database.stages.find(s => s.id === status);
        historyLogs.push({
          id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
          lead_id: lead.id,
          timestamp: new Date().toISOString(),
          type: 'system',
          note: `Status updated from "${oldStage ? oldStage.name : 'Unknown'}" to "${newStage ? newStage.name : 'Unknown'}" via interaction log.`
        });
      }

      if (lead.nextFollowUp !== nextFollowUp) {
        historyLogs.push({
          id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
          lead_id: lead.id,
          timestamp: new Date().toISOString(),
          type: 'system',
          note: nextFollowUp ? `Next follow-up rescheduled for ${new Date(nextFollowUp).toLocaleString()}.` : 'Next follow-up date cleared.'
        });
      }

      const { error: updErr } = await insforge.database
        .from('leads')
        .update({
          status,
          next_follow_up: nextFollowUp
        })
        .eq('id', lead.id);

      if (updErr) throw updErr;

      await insforge.database.from('history_logs').insert(historyLogs);

      this.closeAllModals();

      await this.initDatabase();
      this.refreshCurrentView();

    } catch (e) {
      console.error(e);
      alert('Failed to log follow-up: ' + e.message);
    } finally {
      this.isSaving = false;
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerText = 'Log Interaction';
      }
    }
  }

  /* VIEW 4: SETTINGS PANEL RENDER & LOGIC */
  renderSettings() {
    const stageList = document.getElementById('settings-stage-list');
    if (stageList) {
      stageList.innerHTML = this.database.stages.map((stage, idx) => `
        <div class="stage-manager-item">
          <div class="stage-manager-color" style="background-color: ${stage.color};"></div>
          <div class="stage-manager-name">${stage.name}</div>
          <div class="action-menu">
            <button class="btn-icon" onclick="app.moveStage(${idx}, -1)" title="Move Up" ${idx === 0 ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''}>
              <i data-lucide="arrow-up" style="width: 14px; height: 14px;"></i>
            </button>
            <button class="btn-icon" onclick="app.moveStage(${idx}, 1)" title="Move Down" ${idx === this.database.stages.length - 1 ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''}>
              <i data-lucide="arrow-down" style="width: 14px; height: 14px;"></i>
            </button>
            <button class="btn-icon danger" onclick="app.deletePipelineStage('${stage.id}')" title="Delete Stage" ${this.database.stages.length <= 2 ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''}>
              <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
            </button>
          </div>
        </div>
      `).join('');
    }

    const fieldsList = document.getElementById('settings-fields-list');
    if (fieldsList) {
      if (this.database.customFields.length === 0) {
        fieldsList.innerHTML = `
          <div style="grid-column: 1/-1; text-align: center; padding: 2rem; color: var(--text-muted); font-size: 0.85rem;">
            No custom fields defined. Use the builder below to add fields like "Budget Range" or "Timeline".
          </div>
        `;
      } else {
        fieldsList.innerHTML = this.database.customFields.map(field => `
          <div class="field-manager-card">
            <div class="field-info">
              <span class="field-name">${field.name}</span>
              <span class="field-type">Type: Text box</span>
            </div>
            <button class="btn-danger" style="padding: 0.35rem 0.75rem; font-size:0.8rem; width:fit-content;" onclick="app.deleteCustomField('${field.id}')">
              <i data-lucide="trash-2" style="width: 12px; height: 12px;"></i> Delete
            </button>
          </div>
        `).join('');
      }
    }

    const templatesList = document.getElementById('settings-whatsapp-templates-list');
    if (templatesList) {
      if (!this.database.whatsappTemplates || this.database.whatsappTemplates.length === 0) {
        templatesList.innerHTML = `
          <div style="text-align: center; padding: 2rem; color: var(--text-muted); font-size: 0.85rem; border: 1px dashed var(--border-color); border-radius: var(--radius-md);">
            No WhatsApp templates defined. Add one below.
          </div>
        `;
      } else {
        templatesList.innerHTML = this.database.whatsappTemplates.map(template => `
          <div class="field-manager-card" style="display:flex; flex-direction:column; gap:0.5rem; align-items:stretch; padding:1rem; border:1px solid var(--border-color); border-radius:var(--radius-md); background-color:var(--bg-secondary);">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="field-name" style="font-weight:600;">${template.name}</span>
              <button class="btn-danger" style="padding: 0.35rem 0.75rem; font-size:0.8rem; width:fit-content;" onclick="app.deleteWhatsappTemplate('${template.id}')">
                <i data-lucide="trash-2" style="width: 12px; height: 12px;"></i> Delete
              </button>
            </div>
            <div style="font-size:0.8rem; color:var(--text-secondary); background:var(--bg-primary); padding:0.5rem 0.75rem; border-radius:var(--radius-sm); white-space:pre-wrap; border:1px solid var(--border-color);">${template.template_text}</div>
          </div>
        `).join('');
      }
    }
  }

  // Move stage order in InsForge
  async moveStage(index, direction) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= this.database.stages.length) return;

    if (this.isSaving) return;
    this.isSaving = true;

    const currentStage = this.database.stages[index];
    const targetStage = this.database.stages[targetIdx];

    try {
      const { error: err1 } = await insforge.database
        .from('stages')
        .update({ order_index: targetIdx })
        .eq('id', currentStage.id);

      const { error: err2 } = await insforge.database
        .from('stages')
        .update({ order_index: index })
        .eq('id', targetStage.id);

      if (err1 || err2) throw new Error('Query error');

      await this.initDatabase();
      this.renderSettings();
      if (window.lucide) window.lucide.createIcons();
    } catch (e) {
      console.error(e);
      alert('Failed to re-order stages.');
    } finally {
      this.isSaving = false;
    }
  }

  // Create pipeline stage on InsForge
  async addPipelineStage() {
    const nameInput = document.getElementById('new-stage-name');
    const colorInput = document.getElementById('new-stage-color');
    if (!nameInput) return;

    const name = nameInput.value.trim();
    const color = colorInput ? colorInput.value : '#3b82f6';

    if (!name) {
      alert('Please enter a stage name.');
      return;
    }

    if (this.isSaving) return;
    this.isSaving = true;

    const saveBtn = document.getElementById('settings-add-stage-btn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i data-lucide="plus" style="width: 14px; height: 14px;"></i> Adding...';
      if (window.lucide) window.lucide.createIcons();
    }

    try {
      const newStage = {
        id: 'stage-' + Date.now(),
        name,
        color,
        order_index: this.database.stages.length
      };

      const { error } = await insforge.database
        .from('stages')
        .insert([newStage]);

      if (error) throw error;

      nameInput.value = '';
      await this.initDatabase();
      this.renderSettings();
      if (window.lucide) window.lucide.createIcons();
    } catch (e) {
      console.error(e);
      alert('Failed to add pipeline stage: ' + e.message);
    } finally {
      this.isSaving = false;
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i data-lucide="plus" style="width: 14px; height: 14px;"></i> Add Stage';
        if (window.lucide) window.lucide.createIcons();
      }
    }
  }

  // Delete pipeline stage on InsForge
  async deletePipelineStage(stageId) {
    const stage = this.database.stages.find(s => s.id === stageId);
    if (!stage) return;

    if (this.database.stages.length <= 2) {
      alert('You must have at least 2 pipeline stages!');
      return;
    }

    const count = this.database.leads.filter(l => l.status === stageId).length;

    if (this.isSaving) return;
    this.isSaving = true;

    try {
      if (count > 0) {
        const fallbackStage = this.database.stages.find(s => s.id !== stageId);
        if (!confirm(`Warning: There are ${count} leads currently in "${stage.name}". Deleting this stage will move them to stage "${fallbackStage.name}". Continue?`)) {
          return;
        }
        
        // Reassign leads status
        const { error: updErr } = await insforge.database
          .from('leads')
          .update({ status: fallbackStage.id })
          .eq('status', stageId);

        if (updErr) throw updErr;

        // Log history in DB for reassigned leads
        const reassignLeads = this.database.leads.filter(l => l.status === stageId);
        const historyLogs = reassignLeads.map(l => ({
          id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
          lead_id: l.id,
          timestamp: new Date().toISOString(),
          type: 'system',
          note: `Reassigned status to "${fallbackStage.name}" because stage "${stage.name}" was deleted.`
        }));

        if (historyLogs.length > 0) {
          await insforge.database.from('history_logs').insert(historyLogs);
        }
      }

      const { error: delErr } = await insforge.database
        .from('stages')
        .delete()
        .eq('id', stageId);

      if (delErr) throw delErr;

      await this.initDatabase();
      this.renderSettings();
      if (window.lucide) window.lucide.createIcons();
    } catch (e) {
      console.error(e);
      alert('Failed to delete stage: ' + e.message);
    } finally {
      setTimeout(() => {
        this.isSaving = false;
      }, 300);
    }
  }

  // Add custom info field on InsForge
  async addCustomField() {
    const nameInput = document.getElementById('new-field-name');
    if (!nameInput) return;

    const name = nameInput.value.trim();
    if (!name) {
      alert('Please enter a field name.');
      return;
    }

    if (this.database.customFields.some(f => f.name.toLowerCase() === name.toLowerCase())) {
      alert('A field with this name already exists.');
      return;
    }

    if (this.isSaving) return;
    this.isSaving = true;

    const saveBtn = document.getElementById('settings-add-field-btn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i data-lucide="plus" style="width: 14px; height: 14px;"></i> Adding...';
      if (window.lucide) window.lucide.createIcons();
    }

    try {
      const newField = {
        id: 'field-' + Date.now(),
        name,
        type: 'text'
      };

      const { error } = await insforge.database
        .from('custom_fields')
        .insert([newField]);

      if (error) throw error;

      nameInput.value = '';
      await this.initDatabase();
      this.renderSettings();
      if (window.lucide) window.lucide.createIcons();
    } catch (e) {
      console.error(e);
      alert('Failed to create field: ' + e.message);
    } finally {
      this.isSaving = false;
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i data-lucide="plus" style="width: 14px; height: 14px;"></i> Add Field';
        if (window.lucide) window.lucide.createIcons();
      }
    }
  }

  // Delete custom info field on InsForge
  async deleteCustomField(fieldId) {
    const field = this.database.customFields.find(f => f.id === fieldId);
    if (!field) return;

    if (this.isSaving) return;
    this.isSaving = true;

    try {
      if (confirm(`Are you sure you want to delete custom field "${field.name}"? Existing data entered under this field on your leads will not be visible.`)) {
        const { error } = await insforge.database
          .from('custom_fields')
          .delete()
          .eq('id', fieldId);

        if (error) throw error;

        await this.initDatabase();
        this.renderSettings();
        if (window.lucide) window.lucide.createIcons();
      }
    } catch (e) {
      console.error(e);
      alert('Failed to delete field: ' + e.message);
    } finally {
      setTimeout(() => {
        this.isSaving = false;
      }, 300);
    }
  }

  // JSON Backup export
  exportBackup() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(this.database, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    
    const timestamp = new Date().toISOString().split('T')[0];
    downloadAnchor.setAttribute("download", `crm_leads_backup_${timestamp}.json`);
    
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  }

  // JSON Database restore backup and save to InsForge
  async importBackup(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (this.isSaving) {
      alert('Another operation is currently in progress. Please try again in a moment.');
      event.target.value = '';
      return;
    }
    this.isSaving = true;

    const restoreLabel = document.getElementById('settings-restore-label');
    let originalLabelHtml = '';
    if (restoreLabel) {
      originalLabelHtml = restoreLabel.innerHTML;
      restoreLabel.innerHTML = '<i data-lucide="loader" class="animate-spin" style="width: 16px; height: 16px;"></i> Restoring Backup...';
      if (window.lucide) window.lucide.createIcons();
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const importedData = JSON.parse(e.target.result);
        
        if (Array.isArray(importedData.leads) && Array.isArray(importedData.stages)) {
          if (confirm('Are you sure you want to restore this backup? This will overwrite all current leads and pipeline settings on your InsForge backend.')) {
            
            // 1. Delete all current data
            await insforge.database.from('history_logs').delete().neq('id', '');
            await insforge.database.from('leads').delete().neq('id', '');
            await insforge.database.from('stages').delete().neq('id', '');
            await insforge.database.from('custom_fields').delete().neq('id', '');
            try {
              await insforge.database.from('whatsapp_templates').delete().neq('id', '');
            } catch (e) {
              console.warn('Postgres delete of whatsapp_templates skipped:', e.message);
            }

            // 2. Insert backup stages
            const stagesToInsert = importedData.stages.map((s, idx) => ({
              id: s.id,
              name: s.name,
              color: s.color,
              order_index: s.order_index !== undefined ? s.order_index : idx
            }));
            const { error: errStg } = await insforge.database.from('stages').insert(stagesToInsert);
            if (errStg) throw errStg;

            // 3. Insert backup custom fields
            if (Array.isArray(importedData.customFields) && importedData.customFields.length > 0) {
              const fieldsToInsert = importedData.customFields.map(f => ({
                id: f.id,
                name: f.name,
                type: f.type
              }));
              const { error: errFld } = await insforge.database.from('custom_fields').insert(fieldsToInsert);
              if (errFld) throw errFld;
            }

            // 4. Insert backup leads
            if (importedData.leads.length > 0) {
              const leadsToInsert = importedData.leads.map(l => ({
                id: l.id,
                name: l.name,
                email: l.email,
                phone: l.phone,
                location: l.location,
                campaign: l.campaign,
                platform: l.platform,
                status: l.status,
                budget: l.budget,
                notes: l.notes,
                next_follow_up: l.nextFollowUp,
                date_created: l.dateCreated,
                custom_fields: l.customFields
              }));
              const { error: errLd } = await insforge.database.from('leads').insert(leadsToInsert);
              if (errLd) throw errLd;

              // 5. Insert backup history logs
              const historyToInsert = [];
              importedData.leads.forEach(l => {
                if (l.history) {
                  l.history.forEach(h => {
                    historyToInsert.push({
                      id: 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now(),
                      lead_id: l.id,
                      timestamp: h.timestamp,
                      type: h.type,
                      note: h.note
                    });
                  });
                }
              });
              
              if (historyToInsert.length > 0) {
                const { error: errHist } = await insforge.database.from('history_logs').insert(historyToInsert);
                if (errHist) throw errHist;
              }
            }

            // 6. Insert backup WhatsApp templates
            if (Array.isArray(importedData.whatsappTemplates) && importedData.whatsappTemplates.length > 0) {
              try {
                const templatesToInsert = importedData.whatsappTemplates.map(t => ({
                  id: t.id,
                  name: t.name,
                  template_text: t.template_text
                }));
                const { error: errWt } = await insforge.database.from('whatsapp_templates').insert(templatesToInsert);
                if (errWt) throw errWt;
              } catch (e) {
                console.warn('Postgres restore of whatsapp_templates failed, using local storage fallback:', e.message);
                localStorage.setItem('crm_whatsapp_templates', JSON.stringify(importedData.whatsappTemplates));
              }
            } else {
              localStorage.removeItem('crm_whatsapp_templates');
            }

            await this.initDatabase();
            this.refreshCurrentView();
            alert('Database restored successfully to InsForge cloud!');
          }
        } else {
          alert('Invalid backup format! Missing "leads" or "stages" lists.');
        }
      } catch (err) {
        console.error(err);
        alert('Failed to parse and upload backup JSON: ' + err.message);
      } finally {
        setTimeout(() => {
          this.isSaving = false;
        }, 300);
        if (restoreLabel && originalLabelHtml) {
          restoreLabel.innerHTML = originalLabelHtml;
          if (window.lucide) window.lucide.createIcons();
        }
      }
      
      event.target.value = '';
    };
    reader.readAsText(file);
  }

  /* WHATSAPP AUTOMATIONS AND TEMPLATES */
  openWhatsappModal(leadId) {
    const lead = this.database.leads.find(l => l.id === leadId);
    if (!lead) return;

    this.activeLeadForModal = lead;

    const modal = document.getElementById('whatsapp-modal');
    const leadNameEl = document.getElementById('whatsapp-lead-name');
    const selectEl = document.getElementById('whatsapp-template-select');

    if (!modal || !selectEl) return;

    if (leadNameEl) leadNameEl.textContent = lead.name;

    // Populate templates dropdown
    selectEl.innerHTML = '';
    if (!this.database.whatsappTemplates || this.database.whatsappTemplates.length === 0) {
      selectEl.innerHTML = '<option value="">No templates defined</option>';
    } else {
      this.database.whatsappTemplates.forEach(t => {
        const option = document.createElement('option');
        option.value = t.id;
        option.textContent = t.name;
        selectEl.appendChild(option);
      });
    }

    this.updateWhatsAppMessagePreview();

    modal.classList.add('active');
    if (window.lucide) window.lucide.createIcons();
  }

  updateWhatsAppMessagePreview() {
    const previewEl = document.getElementById('whatsapp-message-body');
    const selectEl = document.getElementById('whatsapp-template-select');
    if (!previewEl || !selectEl || !this.activeLeadForModal) return;

    const selectedId = selectEl.value;
    const template = (this.database.whatsappTemplates || []).find(t => t.id === selectedId);

    if (template) {
      previewEl.value = this.compileTemplate(template.template_text, this.activeLeadForModal);
    } else {
      previewEl.value = '';
    }
  }

  compileTemplate(text, lead) {
    if (!text) return '';
    return text
      .replace(/{Name}/g, lead.name || '')
      .replace(/{Phone}/g, lead.phone || '')
      .replace(/{Campaign}/g, lead.campaign || 'N/A')
      .replace(/{Location}/g, lead.location || 'N/A')
      .replace(/{Budget}/g, lead.budget ? '₹' + parseFloat(lead.budget).toLocaleString('en-IN') : 'N/A');
  }

  async triggerWhatsAppMessage(autoLog = false) {
    const lead = this.activeLeadForModal;
    const messageText = document.getElementById('whatsapp-message-body').value;
    if (!lead || !messageText) return;

    // Clean phone number (keep only digits, and prepend 91 if it's 10 digits representing standard Indian mobile number)
    let phoneClean = (lead.phone || '').replace(/\D/g, '');
    if (phoneClean.length === 10) {
      phoneClean = '91' + phoneClean; // Prepend India country code by default
    }

    if (!phoneClean) {
      alert('This lead does not have a phone number configured!');
      return;
    }

    const whatsappUrl = `https://wa.me/${phoneClean}?text=${encodeURIComponent(messageText)}`;
    
    // Open in new tab
    window.open(whatsappUrl, '_blank');

    if (autoLog) {
      if (this.isSaving) return;
      this.isSaving = true;

      try {
        const logId = 'hist-' + Math.random().toString(36).substr(2, 9) + '-' + Date.now();
        const historyLogs = [
          {
            id: logId,
            lead_id: lead.id,
            timestamp: new Date().toISOString(),
            type: 'followup',
            note: `Sent WhatsApp follow-up: "${messageText}"`
          }
        ];

        const { error } = await insforge.database
          .from('history_logs')
          .insert(historyLogs);

        if (error) throw error;

        await this.initDatabase();
        this.closeAllModals();
        this.refreshCurrentView();
      } catch (e) {
        console.error(e);
        alert('Failed to log WhatsApp interaction: ' + e.message);
      } finally {
        this.isSaving = false;
      }
    } else {
      this.closeAllModals();
    }
  }

  async addWhatsappTemplate() {
    const nameEl = document.getElementById('new-whatsapp-template-name');
    const textEl = document.getElementById('new-whatsapp-template-text');
    if (!nameEl || !textEl) return;

    const name = nameEl.value.trim();
    const text = textEl.value.trim();
    if (!name || !text) return;

    if (this.isSaving) return;
    this.isSaving = true;

    const newTemplate = {
      id: 'wt-' + Date.now(),
      name,
      template_text: text
    };

    try {
      const { error } = await insforge.database
        .from('whatsapp_templates')
        .insert([newTemplate]);

      if (error) throw error;

      await this.initDatabase();
      nameEl.value = '';
      textEl.value = '';
      this.renderSettings();
      if (window.lucide) window.lucide.createIcons();
    } catch (e) {
      console.warn('Postgres write failed, saving to local storage fallback:', e.message);
      this.database.whatsappTemplates = this.database.whatsappTemplates || [];
      this.database.whatsappTemplates.push(newTemplate);
      localStorage.setItem('crm_whatsapp_templates', JSON.stringify(this.database.whatsappTemplates));
      nameEl.value = '';
      textEl.value = '';
      this.renderSettings();
      if (window.lucide) window.lucide.createIcons();
    } finally {
      this.isSaving = false;
    }
  }

  async deleteWhatsappTemplate(templateId) {
    if (confirm('Are you sure you want to delete this WhatsApp template?')) {
      if (this.isSaving) return;
      this.isSaving = true;

      try {
        const { error } = await insforge.database
          .from('whatsapp_templates')
          .delete()
          .eq('id', templateId);

        if (error) throw error;

        await this.initDatabase();
        this.renderSettings();
        if (window.lucide) window.lucide.createIcons();
      } catch (e) {
        console.warn('Postgres delete failed, deleting from local storage fallback:', e.message);
        this.database.whatsappTemplates = (this.database.whatsappTemplates || []).filter(t => t.id !== templateId);
        localStorage.setItem('crm_whatsapp_templates', JSON.stringify(this.database.whatsappTemplates));
        this.renderSettings();
        if (window.lucide) window.lucide.createIcons();
      } finally {
        setTimeout(() => {
          this.isSaving = false;
        }, 300);
      }
    }
  }

  // General helpers
  closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.classList.remove('active');
    });
    this.activeLeadForModal = null;
  }
}

// Initializer
document.addEventListener('DOMContentLoaded', () => {
  window.app = new CRMApp();
});
