import React from 'react';
import { BarChart3, DollarSign, TrendingUp, Package } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { PageHeader, StatCard, formatINR } from '../components/UI';

export default function AnalyticsPage({ data = { metrics: {}, charts: {}, projects: [] } }) {
  const { metrics = {}, charts = {}, projects = [] } = data;
  const projectBudgetChart = projects.map((p) => ({
    name: p.name.slice(0, 18),
    budget: p.budget || 0,
    progress: p.progressPct || 0
  }));

  return (
    <div>
      <PageHeader
        title="Business Intelligence & Profitability Reports"
        subtitle="Real-time financial, operational, and inventory valuation analytics computed directly from PostgreSQL/Prisma records"
      />

      <div className="stats-grid">
        <StatCard label="Total Portfolio Value" value={formatINR(metrics.totalBudget || 0)} meta={`${metrics.projects || 0} total projects`} icon={DollarSign} accent="bronze" />
        <StatCard label="Collected Revenue" value={formatINR(metrics.amountPaid || 0)} meta={`Invoiced: ${formatINR(metrics.totalInvoiced || 0)}`} icon={TrendingUp} accent="sage" />
        <StatCard label="Recorded Costs & POs" value={formatINR(metrics.totalExpenses || 0)} meta="Site expenses + received POs" icon={Package} />
        <StatCard label="Proposal Win Rate" value={`${metrics.proposalConversionRate || 0}%`} meta={`${metrics.approvedProposals || 0} of ${metrics.proposals || 0} approved`} icon={BarChart3} />
      </div>

      <div className="grid-12">
        <div className="col-6 card">
          <h3 className="card-title" style={{ marginBottom: 4 }}>Project Budget Comparison (₹)</h3>
          <p className="card-subtitle" style={{ marginBottom: 16 }}>Contract allocation per active residence</p>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectBudgetChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E5DE" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Bar dataKey="budget" fill="#252522" radius={[6, 6, 0, 0]} name="Budget" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-6 card">
          <h3 className="card-title" style={{ marginBottom: 4 }}>Inventory Stock Valuation by Category (₹)</h3>
          <p className="card-subtitle" style={{ marginBottom: 16 }}>Live stock quantity × cost price</p>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.categoryChart || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E5DE" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Bar dataKey="value" fill="#A88A63" radius={[6, 6, 0, 0]} name="Stock Value" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
