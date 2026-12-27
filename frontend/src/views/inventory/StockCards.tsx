import { useState } from 'react'

import { useStocks } from '../../controllers/useInventory'
import { Card, LoadFailed, Table, TableSkeleton } from '../components/Data'
import { materialOptions, warehouseOptions } from '../../models/lookupApi'
import { Pager, Toolbar } from '../components/RecordControls'
import { SearchSelect } from '../components/SearchSelect'
import { quantityText } from './inventoryShared'

const ALL_WAREHOUSES = warehouseOptions()
const STOCK_PAGE_SIZE = 10

export function StockCard() {
  const [warehouseId, setWarehouseId] = useState('')
  const [materialId, setMaterialId] = useState('')
  const [page, setPage] = useState(1)
  const stocks = useStocks({
    warehouseId: warehouseId === '' ? undefined : warehouseId,
    materialId: materialId === '' ? undefined : materialId,
    page,
    pageSize: STOCK_PAGE_SIZE,
  })

  return (
    <Card title="Semua stok">
      <Toolbar>
        <SearchSelect
          {...ALL_WAREHOUSES}
          id="stock-filter-warehouse"
          label="Saring menurut gudang"
          compact
          allowEmpty
          emptyLabel="Semua gudang"
          className="w-52"
          value={warehouseId}
          onChange={(value) => {
            setWarehouseId(value)
            setPage(1)
          }}
        />
        <SearchSelect
          {...materialOptions}
          id="stock-filter-material"
          label="Saring menurut material"
          compact
          allowEmpty
          emptyLabel="Semua material"
          className="w-52"
          value={materialId}
          onChange={(value) => {
            setMaterialId(value)
            setPage(1)
          }}
        />
      </Toolbar>

      {stocks.isPending ? <TableSkeleton /> : null}
      {stocks.isError ? <LoadFailed onRetry={() => stocks.refetch()} /> : null}
      {stocks.data ? (
        <>
          <Table
            rows={stocks.data.items}
            emptyMessage="Belum ada stok."
            columns={[
              { header: 'Material', cell: (row) => <span className="text-slate-900">{row.materialName}</span> },
              { header: 'Gudang', cell: (row) => row.warehouseName },
              {
                header: 'Jumlah',
                align: 'right',
                cell: (row) => (
                  <span className="font-medium text-slate-900">
                    {quantityText(row.quantity, row.unitOfMeasureCode ?? '')}
                  </span>
                ),
              },
            ]}
          />
          <Pager
            page={stocks.data.page}
            totalPages={stocks.data.totalPages}
            totalItems={stocks.data.totalItems}
            unit="baris stok"
            onChange={setPage}
          />
        </>
      ) : null}
    </Card>
  )
}
