import { requireNativeModule } from "expo-modules-core";
import { PermissionsAndroid, Platform } from "react-native";

type DownloadState = "pending" | "running" | "paused" | "successful" | "failed" | "missing";

interface DownloadStatus {
  state: DownloadState;
  bytesDownloaded: number;
  totalBytes: number;
  errorMessage: string;
}

interface ChatDownloadsNativeModule {
  enqueueDownload(
    url: string,
    headers: Record<string, string>,
    fileName: string,
    mimeType: string,
  ): Promise<number>;
  getDownloadStatus(downloadId: number): Promise<DownloadStatus>;
  saveLocalFile(
    localUri: string,
    fileName: string,
    mimeType: string,
  ): Promise<string>;
}

const getNativeModule = () =>
  requireNativeModule<ChatDownloadsNativeModule>("EstateChatDownloads");

const ensureLegacyStoragePermission = async () => {
  if (Platform.OS !== "android") {
    throw new Error("Downloads are only supported on Android.");
  }
  const androidVersion = Number(Platform.Version);
  if (androidVersion < 23 || androidVersion >= 29) return;

  const permission = PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE;
  const result = await PermissionsAndroid.request(permission, {
    title: "Save chat downloads",
    message: "Allow access to save chat files in Downloads.",
    buttonPositive: "Continue",
  });
  if (result !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error("Storage permission is required to save this file.");
  }
};

const delay = (duration: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, duration));

export async function downloadToDownloads(
  url: string,
  headers: Record<string, string>,
  fileName: string,
  mimeType: string,
) {
  await ensureLegacyStoragePermission();
  const nativeModule = getNativeModule();
  const downloadId = await nativeModule.enqueueDownload(
    url,
    headers,
    fileName,
    mimeType,
  );

  while (true) {
    const status = await nativeModule.getDownloadStatus(downloadId);
    if (status.state === "successful") {
      if (status.bytesDownloaded <= 0) {
        throw new Error("The completed download is empty. Please try again.");
      }
      return;
    }
    if (status.state === "failed" || status.state === "missing") {
      throw new Error(status.errorMessage || "Unable to download this file.");
    }
    await delay(1000);
  }
}

export async function saveLocalFileToDownloads(
  localUri: string,
  fileName: string,
  mimeType: string,
) {
  await ensureLegacyStoragePermission();
  return getNativeModule().saveLocalFile(localUri, fileName, mimeType);
}
