import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Switch,
  Alert,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from "react-native";

import {
  chooseAndCreateObsidianFolder,
  getObsidianSharedStorage,
  disableObsidianSharedStorage,
} from "../services/obsidianStorage";

export default function SharedFolderStorageSettings() {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let mounted = true;

    getObsidianSharedStorage()
      .then((storage) => {
        if (mounted) setEnabled(!!storage?.enabled);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleToggle = async (value) => {
    if (working) return;

    if (!value) {
      Alert.alert(
        "Turn off shared storage?",
        "New downloads will use private app storage. Existing files will not be moved or deleted.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Turn off",
            onPress: async () => {
              setWorking(true);
              try {
                await disableObsidianSharedStorage();
                setEnabled(false);
              } catch (error) {
                Alert.alert("Error", "Could not disable shared storage.");
              } finally {
                setWorking(false);
              }
            },
          },
        ]
      );
      return;
    }

    setWorking(true);
    try {
      const result = await chooseAndCreateObsidianFolder();

      if (result?.granted) {
        setEnabled(true);
        Alert.alert(
          "Shared folder enabled",
          "Your Obsidian Audio and Videos folders are ready."
        );
      }
    } catch (error) {
      Alert.alert(
        "Could not enable shared storage",
        error?.message || "Please try again."
      );
    } finally {
      setWorking(false);
    }
  };

  if (Platform.OS !== "android") return null;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.info}>
          <Text style={styles.title}>Save to shared folder</Text>
          <Text style={styles.description}>
            {enabled
              ? "Shared storage is enabled"
              : "Keep downloads in private app storage"}
          </Text>
        </View>

        {working || loading ? (
          <ActivityIndicator size="small" color="#FF6B6B" />
        ) : (
          <Switch
            value={enabled}
            onValueChange={handleToggle}
            trackColor={{ false: "#777777", true: "#FF6B6B" }}
            thumbColor="#FFFFFF"
          />
        )}
      </View>

      {enabled && (
        <Text style={styles.folder}>
          Obsidian / Audio · Videos
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: "#202020",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  info: {
    flex: 1,
    marginRight: 12,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  description: {
    color: "#AAAAAA",
    fontSize: 12,
    marginTop: 5,
  },
  folder: {
    color: "#FF6B6B",
    fontSize: 12,
    marginTop: 12,
  },
});
