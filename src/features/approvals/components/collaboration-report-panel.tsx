'use client'

import Link from 'next/link'
import { ArrowCounterClockwiseIcon, TrendUpIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Panel } from '@/components/ui/panel'
import { formatDateTimeId, formatNumberId } from '@/shared/format'
import { useCollaborationReportQuery, useResetLearningMutation } from '../hooks/use-approvals'
import type { CollaborationReport } from '../types'

function formatDecisionTime(minutes: number | null): string {
  if (minutes === null) return 'Belum ada'
  if (minutes < 60) return `${minutes} menit`
  const hours = Math.round((minutes / 60) * 10) / 10
  return `${hours.toLocaleString('id-ID')} jam`
}

function ReportStatsBand({ report }: { report: CollaborationReport }) {
  return (
    <Panel
      variant="muted"
      aria-label="Rapor kerja sama manusia dan asisten"
      className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 lg:grid-cols-4"
    >
      <div className="flex flex-col gap-1 bg-card p-5">
        <span className="text-sm font-medium text-muted-foreground">Disetujui</span>
        <span className="type-heading type-numeric text-foreground">{report.approvedPercent}%</span>
        <span className="text-xs text-muted-foreground">
          Dari {formatNumberId(report.totalDecided)} keputusan (90 hari)
        </span>
      </div>
      <div className="flex flex-col gap-1 bg-card p-5">
        <span className="text-sm font-medium text-muted-foreground">Diedit dulu</span>
        <span className="type-heading type-numeric text-foreground">{report.modifiedPercent}%</span>
        <span className="text-xs text-muted-foreground">
          {report.learnedAdjustmentsCount > 0
            ? `${report.learnedAdjustmentsCount} barang disesuaikan otomatis`
            : 'Belum ada pola koreksi berulang'}
        </span>
      </div>
      <div className="flex flex-col gap-1 bg-card p-5">
        <span className="text-sm font-medium text-muted-foreground">Ditolak</span>
        <span className="type-heading type-numeric text-foreground">{report.rejectedPercent}%</span>
        <span className="text-xs text-muted-foreground">
          {report.topRejectReasons[0]
            ? `Terbanyak: ${report.topRejectReasons[0].label} (${report.topRejectReasons[0].count}x)`
            : 'Belum ada alasan tolak tercatat'}
        </span>
      </div>
      <div className="flex flex-col gap-1 bg-card p-5">
        <span className="text-sm font-medium text-muted-foreground">Median waktu putus</span>
        <span className="type-heading type-numeric text-foreground">
          {formatDecisionTime(report.medianDecisionMinutes)}
        </span>
        <span className="text-xs text-muted-foreground">
          Rentetan belanja mulus: {report.autoRestockStreak}/10
        </span>
      </div>
    </Panel>
  )
}

function OutcomesCard({ outcomes }: { outcomes: CollaborationReport['outcomes'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Perubahan setelah saran (7 hari)</CardTitle>
        <CardDescription>
          Perbandingan angka toko sebelum dan sesudah saran dijalankan, bukan klaim sebab-akibat
          tunggal.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {outcomes.length === 0 ? (
          <DataEmptyState
            title="Belum ada perubahan terukur"
            description="Belum ada saran yang dijalankan untuk diukur perubahannya."
            className="py-8"
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {outcomes.map((item) => (
              <li key={item.proposalId} className="flex flex-col gap-1 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">{item.title}</span>
                  <Badge variant={item.status === 'measured' ? 'secondary' : 'outline'}>
                    {item.status === 'measured' ? 'Terukur' : 'Menunggu 7 hari'}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{item.summary}</p>
                {item.calendarNote && (
                  <p className="text-xs text-muted-foreground">{item.calendarNote}</p>
                )}
                <span className="text-xs text-muted-foreground">
                  Dijalankan {formatDateTimeId(item.executedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export function CollaborationReportPanel({ canGovern }: { canGovern: boolean }) {
  const routes = useDashboardRoutes()
  const query = useCollaborationReportQuery(true)
  const resetMutation = useResetLearningMutation()

  if (query.isPending) return <DataLoadingState rows={3} />
  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />

  const report = query.data
  if (!report || report.totalDecided === 0) {
    return (
      <DataEmptyState
        title="Belum ada rapor kerja sama"
        description="Setelah kamu menyetujui, mengubah, atau menolak saran asisten, rapor dan hasil perubahan 7 hari akan tampil di sini."
      />
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {report.autoRestockOfferEligible && canGovern && (
        <Alert variant="info" role="status">
          <TrendUpIcon weight="duotone" aria-hidden="true" />
          <AlertTitle>Siap naik ke belanja otomatis dalam batas rupiah</AlertTitle>
          <AlertDescription>
            Kamu sudah menyetujui {report.autoRestockStreak} saran belanja stok berturut-turut tanpa
            edit. Kamu bisa mengaktifkan belanja otomatis dengan batas aman di Pengaturan Asisten.
            Satu penolakan akan mengembalikannya ke persetujuan manual.
          </AlertDescription>
          <AlertAction>
            <Button variant="outline" render={<Link href={routes.SETTINGS_ASSISTANT} />}>
              Atur di Pengaturan
            </Button>
          </AlertAction>
        </Alert>
      )}
      <ReportStatsBand report={report} />
      {report.learnedAdjustmentsCount > 0 && canGovern && (
        <Panel className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p className="text-sm text-muted-foreground">
            Asisten menyesuaikan jumlah saran belanja untuk {report.learnedAdjustmentsCount} barang
            berdasarkan koreksimu sebelumnya.
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={resetMutation.isPending}
            onClick={() => resetMutation.mutate()}
          >
            <ArrowCounterClockwiseIcon
              weight="duotone"
              data-icon="inline-start"
              aria-hidden="true"
            />
            <span>{resetMutation.isPending ? 'Mengatur ulang…' : 'Atur Ulang Pembelajaran'}</span>
          </Button>
        </Panel>
      )}
      <OutcomesCard outcomes={report.outcomes} />
    </div>
  )
}
