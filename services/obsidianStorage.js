import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";

const SAF = FileSystem.StorageAccessFramework;

const STORAGE_KEY = "@obsidian/shared_storage_v1";

function decodeUri(uri) {
  try {
    return decodeURIComponent(uri);
  } catch {
    return uri;
  }
}

async function findChildDirectory(parentUri, name) {
  const children = await SAF.readDirectoryAsync(parentUri);

  return (
    children.find((uri) => {
      const decoded = decodeUri(uri);
      return (
        decoded.endsWith(`/${name}`) ||
        decoded.endsWith(`:${name}`)
      );
    }) || null
  );
}

async function createOrGetDirectory(parentUri, name) {
  const existing = await findChildDirectory(parentUri, name);

  if (existing) {
    return existing;
  }

  try {
    return await SAF.makeDirectoryAsync(parentUri, name);
  } catch (error) {
    // It may already have been created, or Android may have
    // returned an error while resolving the directory.
    const createdOrExisting = await findChildDirectory(
      parentUri,
      name
    );

    if (createdOrExisting) {
      return createdOrExisting;
    }

    throw error;
  }
}

/**
 * Opens Android's folder picker and creates:
 *
 * Selected folder/
 *   Obsidian/
 *     Audio/
 *     Videos/
 *
 * This does not move or delete existing private downloads.
 */
export async function chooseAndCreateObsidianFolder() {
  if (!SAF) {
    throw new Error(
      "Android shared storage is not available on this device."
    );
  }

  // Suggest the phone's Music folder as the starting location.
  // The user can choose another folder in Android's picker.
  const suggestedFolder =
    SAF.getUriForDirectoryInRoot("Music");

  const permission =
    await SAF.requestDirectoryPermissionsAsync(
      suggestedFolder
    );

  if (!permission.granted || !permission.directoryUri) {
    return {
      granted: false,
      cancelled: true,
    };
  }

  const selectedParentUri = permission.directoryUri;

  const obsidianUri = await createOrGetDirectory(
    selectedParentUri,
    "Obsidian"
  );

  const audioUri = await createOrGetDirectory(
    obsidianUri,
    "Audio"
  );

  const videosUri = await createOrGetDirectory(
    obsidianUri,
    "Videos"
  );

  const storage = {
    enabled: true,
    selectedParentUri,
    obsidianUri,
    audioUri,
    videosUri,
    createdAt: new Date().toISOString(),
  };

  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(storage)
  );

  return {
    granted: true,
    storage,
  };
}

/**
 * Returns the saved shared-storage configuration,
 * or null when the user has not enabled it.
 */
export async function getObsidianSharedStorage() {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);

    if (!saved) {
      return null;
    }

    return JSON.parse(saved);
  } catch {
    return null;
  }
}

/**
 * Returns the shared destination for a media type.
 * The downloader can use this after we connect SAF writing.
 */
export async function getSharedDownloadFolder(mediaType) {
  const storage = await getObsidianSharedStorage();

  if (!storage?.enabled) {
    return null;
  }

  return mediaType === "video"
    ? storage.videosUri
    : storage.audioUri;
}

/**
 * User can turn shared storage off in Settings.
 * This removes Obsidian's saved preference only.
 * It does not delete files or revoke Android's permission.
 */
export async function disableObsidianSharedStorage() {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
