import { useMutation } from '@tanstack/react-query'

import { locationReportApi } from '../models/locationReportApi'
import type { FileSession } from '../models/reportApi'
import { saveFile } from '../shared/saveFile'
import { clearSession, getAccessToken } from './sessionStore'

const FILE_SESSION: FileSession = { accessToken: getAccessToken, onExpired: clearSession }

export function useDownloadSiteReport() {
  return useMutation({
    mutationFn: async (savedLocationId: string) => saveFile(await locationReportApi.site(savedLocationId, FILE_SESSION)),
  })
}

export function useDownloadComparisonReport() {
  return useMutation({
    mutationFn: async (comparisonId: string) => saveFile(await locationReportApi.comparison(comparisonId, FILE_SESSION)),
  })
}
