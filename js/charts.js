// Custom SVG Chart Rendering Engine for Meta Ads Leads CRM

class CRMCharts {
  constructor() {
    this.colors = {
      blue: ['#3b82f6', '#2563eb'],
      indigo: ['#6366f1', '#4f46e5'],
      emerald: ['#10b981', '#059669'],
      amber: ['#f59e0b', '#d97706'],
      rose: ['#f43f5e', '#e11d48'],
      purple: ['#8b5cf6', '#7c3aed'],
      grid: '#e2e8f0',
      text: '#475569'
    };
  }

  // Draw Lead Pipeline Funnel Chart (Horizontal aligned blocks)
  renderFunnel(containerId, leads, stages) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    // Count leads per stage
    const stageCounts = {};
    stages.forEach(s => stageCounts[s.id] = 0);
    leads.forEach(l => {
      if (stageCounts[l.status] !== undefined) {
        stageCounts[l.status]++;
      }
    });

    const totalLeads = leads.length;
    const items = stages.map((s, idx) => ({
      name: s.name,
      count: stageCounts[s.id],
      color: s.color || '#3b82f6'
    }));

    if (totalLeads === 0) {
      this.renderEmptyState(container, 'No lead data available for funnel.');
      return;
    }

    const width = container.clientWidth || 400;
    const height = 250;
    const rowHeight = Math.min(36, height / (items.length || 1));
    const padding = 12;
    
    let svgHtml = `<svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="font-family: inherit;">`;
    
    // Draw horizontal bars
    items.forEach((item, index) => {
      const y = index * (rowHeight + padding) + padding;
      // Width proportional to leads count, with minimum width for visibility
      const maxVal = Math.max(...items.map(i => i.count)) || 1;
      const barPercent = item.count / maxVal;
      const barWidth = Math.max(15, (width - 160) * barPercent);
      const conversionRate = totalLeads > 0 ? Math.round((item.count / totalLeads) * 100) : 0;

      svgHtml += `
        <!-- Funnel Row ${index} -->
        <g class="funnel-row" style="cursor: pointer;">
          <!-- Stage Label -->
          <text x="10" y="${y + rowHeight/2 + 5}" fill="${this.colors.text}" font-size="12" font-weight="600">${item.name}</text>
          
          <!-- Bar Background -->
          <rect x="130" y="${y}" width="${width - 150}" height="${rowHeight}" rx="6" fill="#f1f5f9" />
          
          <!-- Colored Value Bar -->
          <rect x="130" y="${y}" width="${barWidth}" height="${rowHeight}" rx="6" fill="${item.color}">
            <animate attributeName="width" from="0" to="${barWidth}" dur="0.8s" fill="freeze" />
          </rect>
          
          <!-- Value Label -->
          <text x="${140 + barWidth}" y="${y + rowHeight/2 + 5}" fill="${this.colors.text}" font-size="12" font-weight="700">
            ${item.count} <tspan font-weight="normal" fill="#94a3b8" font-size="11">(${conversionRate}%)</tspan>
          </text>
        </g>
      `;
    });

    svgHtml += '</svg>';
    container.innerHTML = svgHtml;
  }

  // Draw Value/Budget by Meta Ads Campaign (Vertical Bar Chart)
  renderCampaignValue(containerId, leads) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    // Group budgets by campaign name
    const campaignTotals = {};
    leads.forEach(l => {
      const camp = l.campaign || 'Direct / Unknown';
      const budget = parseFloat(l.budget) || 0;
      if (!campaignTotals[camp]) campaignTotals[camp] = 0;
      campaignTotals[camp] += budget;
    });

    const campaigns = Object.keys(campaignTotals).map(name => ({
      name,
      value: campaignTotals[name]
    })).sort((a, b) => b.value - a.value).slice(0, 5); // top 5 campaigns

    const totalValue = campaigns.reduce((acc, c) => acc + c.value, 0);

    if (totalValue === 0) {
      this.renderEmptyState(container, 'No lead budget/deal value found.');
      return;
    }

    const width = container.clientWidth || 300;
    const height = 250;
    const chartHeight = height - 50;
    const chartWidth = width - 40;
    const padding = 10;
    const barWidth = Math.max(20, (chartWidth / (campaigns.length || 1)) - 30);
    const maxValue = Math.max(...campaigns.map(c => c.value)) || 1;

    let svgHtml = `<svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="font-family: inherit;">
      <defs>
        <linearGradient id="blueGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${this.colors.blue[0]}" />
          <stop offset="100%" stop-color="${this.colors.blue[1]}" />
        </linearGradient>
      </defs>
    `;

    // Draw baseline
    svgHtml += `<line x1="30" y1="${chartHeight}" x2="${width - 10}" y2="${chartHeight}" stroke="${this.colors.grid}" stroke-width="1" />`;

    campaigns.forEach((camp, index) => {
      const x = 30 + index * (barWidth + 25) + 10;
      const barHeight = (camp.value / maxValue) * (chartHeight - 40);
      const y = chartHeight - barHeight;

      // Shorten campaign name for label
      let label = camp.name;
      if (label.length > 12) label = label.slice(0, 10) + '...';

      svgHtml += `
        <g class="chart-bar" style="cursor: pointer;">
          <!-- Tooltip title -->
          <title>${camp.name}: ₹${camp.value.toLocaleString('en-IN')}</title>
          
          <!-- Value text -->
          <text x="${x + barWidth/2}" y="${y - 8}" fill="${this.colors.text}" font-size="10" font-weight="700" text-anchor="middle">
            ₹${Math.round(camp.value).toLocaleString('en-IN')}
          </text>
          
          <!-- Bar -->
          <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="4" fill="url(#blueGrad)">
            <animate attributeName="height" from="0" to="${barHeight}" dur="0.8s" fill="freeze" />
            <animate attributeName="y" from="${chartHeight}" to="${y}" dur="0.8s" fill="freeze" />
          </rect>
          
          <!-- Label -->
          <text x="${x + barWidth/2}" y="${chartHeight + 18}" fill="${this.colors.text}" font-size="10" font-weight="500" text-anchor="middle">
            ${label}
          </text>
        </g>
      `;
    });

    svgHtml += '</svg>';
    container.innerHTML = svgHtml;
  }

  // Draw 7-Day Lead Volume Trend Line Chart
  renderLeadTrend(containerId, leads) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    // Calculate count of leads for the last 7 days
    const dates = [];
    const dateCounts = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      dates.push(dateStr);
      dateCounts[dateStr] = 0;
    }

    leads.forEach(l => {
      if (l.dateCreated) {
        const leadDate = l.dateCreated.split('T')[0];
        if (dateCounts[leadDate] !== undefined) {
          dateCounts[leadDate]++;
        }
      }
    });

    const data = dates.map(d => dateCounts[d]);
    const maxVal = Math.max(...data, 4); // Default grid size height min 4 leads

    const width = container.clientWidth || 600;
    const height = 250;
    const paddingX = 40;
    const paddingY = 30;
    const chartWidth = width - paddingX * 2;
    const chartHeight = height - paddingY * 2;
    const stepX = chartWidth / 6;

    let svgHtml = `<svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="font-family: inherit;">
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4f46e5" stop-opacity="0.2"/>
          <stop offset="100%" stop-color="#4f46e5" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
    `;

    // Horizontal gridlines
    for (let i = 0; i <= 4; i++) {
      const y = paddingY + (chartHeight / 4) * i;
      const labelVal = Math.round(maxVal - (maxVal / 4) * i);
      svgHtml += `
        <line x1="${paddingX}" y1="${y}" x2="${width - paddingX}" y2="${y}" stroke="${this.colors.grid}" stroke-dasharray="3,3" />
        <text x="${paddingX - 10}" y="${y + 4}" fill="#94a3b8" font-size="10" text-anchor="end">${labelVal}</text>
      `;
    }

    // Map data to SVG points
    const points = data.map((val, idx) => {
      const x = paddingX + idx * stepX;
      const y = paddingY + chartHeight - (val / maxVal) * chartHeight;
      return { x, y, val, date: dates[idx] };
    });

    // Create line path and area path
    let pathD = `M ${points[0].x} ${points[0].y}`;
    let areaD = `M ${points[0].x} ${paddingY + chartHeight} L ${points[0].x} ${points[0].y}`;
    
    // Draw smooth bezier/line
    for (let i = 1; i < points.length; i++) {
      pathD += ` L ${points[i].x} ${points[i].y}`;
      areaD += ` L ${points[i].x} ${points[i].y}`;
    }
    
    areaD += ` L ${points[points.length - 1].x} ${paddingY + chartHeight} Z`;

    // Add Area
    svgHtml += `<path d="${areaD}" fill="url(#areaGrad)">
      <animate attributeName="opacity" from="0" to="1" dur="0.8s" />
    </path>`;

    // Add Line
    svgHtml += `<path d="${pathD}" fill="none" stroke="${this.colors.indigo[0]}" stroke-width="3" stroke-linecap="round">
      <animate attributeName="stroke-dashoffset" from="1000" to="0" dur="1s" />
    </path>`;

    // Add dots and labels
    points.forEach((pt, idx) => {
      // Date label format: Mon/Day
      const dObj = new Date(pt.date);
      const label = dObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

      svgHtml += `
        <g class="chart-point">
          <!-- Dot -->
          <circle cx="${pt.x}" cy="${pt.y}" r="4" fill="white" stroke="${this.colors.indigo[0]}" stroke-width="2" style="cursor: pointer;">
            <title>${pt.date}: ${pt.val} Lead(s)</title>
          </circle>
          
          <!-- Label below chart -->
          <text x="${pt.x}" y="${paddingY + chartHeight + 18}" fill="${this.colors.text}" font-size="10" font-weight="500" text-anchor="middle">
            ${label}
          </text>
        </g>
      `;
    });

    svgHtml += '</svg>';
    container.innerHTML = svgHtml;
  }

  // Draw empty helper state
  renderEmptyState(container, text) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 1rem 0;">
        <div class="empty-state-icon" style="width: 44px; height: 44px; font-size: 1.25rem;">📊</div>
        <div class="empty-state-title" style="font-size: 0.9rem;">${text}</div>
        <div class="empty-state-text" style="font-size: 0.775rem;">Create a lead with relevant data to populate this dashboard graph.</div>
      </div>
    `;
  }
}

window.crmCharts = new CRMCharts();
