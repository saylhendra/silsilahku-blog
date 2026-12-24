import { describe, expect, it } from 'vitest'
import { isPhotoFileError, PHOTO_BATCH_MAX_LISTED, photoBatchMessage } from '../shared/utils/photo-batch'

describe('isPhotoFileError', () => {
  it('is true only for errors about the file itself', () => {
    for (const status of [413, 415, 422]) expect(isPhotoFileError(status)).toBe(true)
    for (const status of [401, 403, 404, 409, 500, undefined]) expect(isPhotoFileError(status)).toBe(false)
  })
})

describe('photoBatchMessage', () => {
  it('is empty when everything was uploaded', () => {
    expect(photoBatchMessage({ picked: 3, uploaded: 3, failures: [], overLimit: 0 })).toBe('')
  })

  it('shows only the reason for a single photo', () => {
    expect(photoBatchMessage({ picked: 1, uploaded: 0, failures: [{ name: 'a.jpg', message: 'Rusak' }], overLimit: 0 })).toBe('Rusak')
  })

  it('names failed photos and counts the ones over the limit', () => {
    expect(photoBatchMessage({ picked: 5, uploaded: 2, failures: [{ name: 'a.jpg', message: 'Rusak' }], overLimit: 2 }))
      .toBe('2 dari 5 foto berhasil diunggah.\na.jpg: Rusak\n2 foto tidak diunggah karena melebihi batas.')
  })

  it('counts photos that were not tried after the batch stopped', () => {
    expect(photoBatchMessage({ picked: 4, uploaded: 1, failures: [{ name: 'b.jpg', message: 'Gagal' }], overLimit: 0 }))
      .toBe('1 dari 4 foto berhasil diunggah.\nb.jpg: Gagal\n2 foto belum diunggah. Silakan pilih lagi.')
  })

  it('lists a limited number of failures', () => {
    const failures = Array.from({ length: PHOTO_BATCH_MAX_LISTED + 3 }, (_, i) => ({ name: `${i}.jpg`, message: 'Rusak' }))
    const lines = photoBatchMessage({ picked: failures.length, uploaded: 0, failures, overLimit: 0 }).split('\n')
    expect(lines).toHaveLength(PHOTO_BATCH_MAX_LISTED + 2)
    expect(lines.at(-1)).toBe('3 foto lain juga gagal.')
  })
})
