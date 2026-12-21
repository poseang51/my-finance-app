import { useSyncExternalStore } from 'react'
import { getDriveStatus, subscribeDriveStatus, type DriveStatus } from '../services/drive/driveBackupService'

// The current Google Drive backup status; the component re-renders when it changes.
export function useDriveStatus(): DriveStatus {
  return useSyncExternalStore(subscribeDriveStatus, getDriveStatus)
}
