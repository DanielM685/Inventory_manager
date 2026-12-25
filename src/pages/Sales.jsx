import { useState } from 'react'
import PageHeader from '../components/PageHeader'
import SectionTabs from '../components/SectionTabs'
import { PAGE } from '../components/styles'
import ProceduresView from './sales/ProceduresView'
import DirectSalesView from './sales/DirectSalesView'
import TemplatesView from './sales/TemplatesView'
import ReportsView from './sales/ReportsView'

const TABS = [
  { key: 'procedures', label: 'Procedimientos' },
  { key: 'direct-sales', label: 'Venta de productos' },
  { key: 'templates', label: 'Procedimientos frecuentes' },
  { key: 'reports', label: 'Reportes' }
]

function Sales() {
  const [activeTab, setActiveTab] = useState('procedures')

  return (
    <div className={PAGE}>
      <PageHeader
        title="Procedimientos y ventas"
        description="Registra procedimientos y ventas, consulta el historial y analiza tus reportes."
      />

      <SectionTabs
        label="Vistas de procedimientos y ventas"
        tabs={TABS}
        activeKey={activeTab}
        onSelect={setActiveTab}
      />

      {activeTab === 'procedures' && <ProceduresView />}
      {activeTab === 'direct-sales' && <DirectSalesView />}
      {activeTab === 'templates' && <TemplatesView />}
      {activeTab === 'reports' && <ReportsView />}
    </div>
  )
}

export default Sales
