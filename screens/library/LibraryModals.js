import React from "react";
import {
  View, Text, TextInput, TouchableOpacity, Modal, Image, ScrollView, FlatList, Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { reportScrollY } from "../../utils/shellScroll";

export default function LibraryModals(p) {
  const {
addItemToFolder,
    addSongsCandidates,
    addTrackToPlaylist,
    art,
    chooseGroupPlaylist,
    choosePersonalPlaylist,
    folders,
    groupAddCandidates,
    groupFriends,
    id,
    key,
    keyExtractor,
    loadAll,
    map,
    name,
    next,
    on,
    openAddMembers,
    perm,
    pickGroupArtImage,
    playlists,
    reportScrollY,
    result,
    s,
    selectedPlaylist,
    setAddMembersSelected,
    setAddMembersVisible,
    setAddSongsSelectedIds,
    setAddSongsVisible,
    setCreateChoiceVisible,
    setEditPlaylistArt,
    setEditPlaylistName,
    setEditPlaylistVisible,
    setFolderPickerVisible,
    setGroupAddSelectedIds,
    setGroupAddVisible,
    setGroupCreateStep,
    setGroupCreateVisible,
    setGroupInfoName,
    setGroupInfoVisible,
    setGroupName,
    setGroupSelectedFriendIds,
    setPickerVisible,
    setPromptValue,
    setPromptVisible,
    styles,
    submitAddMembers,
    submitGroupAddSongs,
    submitGroupInfo,
    submitGroupPlaylist,
    submitPrompt,
    tracks,
    updatePlaylist,
    value
  } = p;

  return (
    <>
      {/* Prompt Modal */}
      <Modal visible={promptVisible} transparent animationType="fade" onRequestClose={() => setPromptVisible(false)}>
        <View style={styles.promptBackdrop}>
          <View style={styles.promptCard}>
            <Text style={styles.promptTitle}>
              {promptMode === "folder" ? "New Folder" : promptMode === "playlist" ? "New Playlist" : "Edit Title"}
            </Text>
            <TextInput
              value={promptValue}
              onChangeText={setPromptValue}
              placeholder="Name"
              placeholderTextColor="rgba(255,255,255,0.4)"
              style={styles.promptInput}
              autoFocus
            />
            <View style={styles.promptButtons}>
              <TouchableOpacity onPress={() => setPromptVisible(false)} style={styles.promptButton}>
                <Text style={styles.promptButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={submitPrompt} style={[styles.promptButton, styles.promptButtonPrimary]}>
                <Text style={styles.promptButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add to Playlist Picker */}
      <Modal visible={pickerVisible} transparent animationType="fade" onRequestClose={() => setPickerVisible(false)}>
        <TouchableOpacity style={styles.promptBackdrop} activeOpacity={1} onPress={() => setPickerVisible(false)}>
          <View style={styles.promptCard}>
            <Text style={styles.promptTitle}>Add to Playlist</Text>
            {playlists.length === 0 ? (
              <Text style={styles.emptyText}>No playlists yet — create one first.</Text>
            ) : (
              playlists.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={styles.pickerRow}
                  onPress={async () => {
                    if (pickerTarget) await addTrackToPlaylist(p.id, pickerTarget.id);
                    setPickerVisible(false);
                    loadAll();
                  }}
                >
                  <Text style={styles.pickerRowText}>{p.name}</Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Add to Folder Picker */}
      <Modal visible={folderPickerVisible} transparent animationType="fade" onRequestClose={() => setFolderPickerVisible(false)}>
        <TouchableOpacity style={styles.promptBackdrop} activeOpacity={1} onPress={() => setFolderPickerVisible(false)}>
          <View style={styles.promptCard}>
            <Text style={styles.promptTitle}>Add to Folder</Text>
            {folders.length === 0 ? (
              <Text style={styles.emptyText}>No folders yet — create one first.</Text>
            ) : (
              folders.map((f) => (
                <TouchableOpacity
                  key={f.id}
                  style={styles.pickerRow}
                  onPress={async () => {
                    if (folderPickerTarget) await addItemToFolder(f.id, folderPickerTarget.id);
                    setFolderPickerVisible(false);
                    loadAll();
                  }}
                >
                  <Text style={styles.pickerRowText}>{f.name}</Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Edit Playlist Modal */}
      <Modal visible={editPlaylistVisible} transparent animationType="fade" onRequestClose={() => setEditPlaylistVisible(false)}>
        <View style={styles.promptBackdrop}>
          <View style={styles.promptCard}>
            <Text style={styles.promptTitle}>Edit Playlist</Text>
            <Text style={styles.editPlaylistLabel}>Playlist Name</Text>
            <TextInput
              value={editPlaylistName}
              onChangeText={setEditPlaylistName}
              placeholder="Name"
              placeholderTextColor="rgba(255,255,255,0.4)"
              style={styles.promptInput}
            />
            <Text style={styles.editPlaylistLabel}>Cover Image</Text>
            <TouchableOpacity
              style={styles.imagePickButton}
              onPress={async () => {
                const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (!perm.granted) {
                  Alert.alert("Permission needed", "Allow photo access to choose a playlist image.");
                  return;
                }
                const result = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ImagePicker.MediaTypeOptions.Images,
                  quality: 0.7,
                  allowsEditing: true,
                  aspect: [1, 1],
                });
                if (!result.canceled && result.assets?.[0]?.uri) {
                  setEditPlaylistArt(result.assets[0].uri);
                }
              }}
            >
              {editPlaylistArt ? (
                <Image source={{ uri: editPlaylistArt }} style={styles.imagePickPreview} />
              ) : (
                <Ionicons name="image-outline" size={22} color="rgba(255,255,255,0.5)" />
              )}
              <Text style={styles.imagePickText}>{editPlaylistArt ? "Change Image" : "Choose Image"}</Text>
            </TouchableOpacity>
            <View style={styles.promptButtons}>
              <TouchableOpacity onPress={() => setEditPlaylistVisible(false)} style={styles.promptButton}>
                <Text style={styles.promptButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  if (editPlaylistTarget) {
                    await updatePlaylist(editPlaylistTarget.id, {
                      name: editPlaylistName.trim() || editPlaylistTarget.name,
                      art: editPlaylistArt.trim() || null,
                    });
                    loadAll();
                  }
                  setEditPlaylistVisible(false);
                }}
                style={[styles.promptButton, styles.promptButtonPrimary]}
              >
                <Text style={styles.promptButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add songs to a Group Playlist - only tracks with a source_url can
          be shared, since that's what other members' devices re-fetch from */}
      <Modal visible={groupAddVisible} transparent animationType="fade" onRequestClose={() => setGroupAddVisible(false)}>
        <View style={styles.promptBackdrop}>
          <View style={[styles.promptCard, { maxHeight: "70%" }]}>
            <Text style={styles.promptTitle}>Add Songs</Text>
            <FlatList onScroll={(e) => reportScrollY(e.nativeEvent.contentOffset.y)} scrollEventThrottle={32}
              data={groupAddCandidates}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => {
                const checked = groupAddSelectedIds.has(item.id);
                return (
                  <TouchableOpacity
                    style={[styles.addSongRow, item.__alreadyAdded && styles.addSongRowDisabled]}
                    disabled={item.__alreadyAdded}
                    onPress={() => {
                      setGroupAddSelectedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(item.id)) next.delete(item.id);
                        else next.add(item.id);
                        return next;
                      });
                    }}
                  >
                    <View style={[styles.editCheckbox, checked && styles.editCheckboxChecked]}>
                      {checked && <Ionicons name="checkmark" size={14} color="#000" />}
                    </View>
                    <Text numberOfLines={1} style={[styles.addSongTitle, item.__alreadyAdded && styles.addSongTitleDisabled]}>
                      {item.title}{item.__alreadyAdded ? " (already added)" : ""}
                    </Text>
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  No shareable songs yet - only songs downloaded from Search can be added to group playlists.
                </Text>
              }
            />
            <View style={styles.promptButtons}>
              <TouchableOpacity onPress={() => setGroupAddVisible(false)} style={styles.promptButton}>
                <Text style={styles.promptButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={submitGroupAddSongs}
                disabled={groupAddBusy}
                style={[styles.promptButton, styles.promptButtonPrimary, groupAddBusy && { opacity: 0.6 }]}
              >
                <Text style={styles.promptButtonText}>{groupAddBusy ? "Adding..." : "Add"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Group Playlist info - name + image picker (no URL entry) */}
      <Modal visible={addMembersVisible} transparent animationType="fade" onRequestClose={() => setAddMembersVisible(false)}>
        <View style={styles.promptBackdrop}>
          <View style={[styles.promptCard, { maxHeight: "75%" }]}>
            <Text style={styles.promptTitle}>Add friends to playlist</Text>
            {addMembersLoading ? (
              <Text style={styles.emptyText}>Loading friends...</Text>
            ) : (
              <FlatList
                data={addMembersFriends}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => {
                  const checked = addMembersSelected.has(item.id);
                  return (
                    <TouchableOpacity
                      style={styles.addSongRow}
                      onPress={() => {
                        setAddMembersSelected((prev) => {
                          const next = new Set(prev);
                          if (next.has(item.id)) next.delete(item.id);
                          else next.add(item.id);
                          return next;
                        });
                      }}
                    >
                      <View style={[styles.editCheckbox, checked && styles.editCheckboxChecked]}>
                        {checked && <Ionicons name="checkmark" size={14} color="#000" />}
                      </View>
                      <Text style={styles.addSongTitle}>{item.username}</Text>
                    </TouchableOpacity>
                  );
                }}
                ListEmptyComponent={<Text style={styles.emptyText}>No friends to add.</Text>}
              />
            )}
            {!!addMembersMsg && <Text style={{ color: "#FF8A8A", fontSize: 12, marginTop: 6 }}>{addMembersMsg}</Text>}
            <View style={styles.promptButtons}>
              <TouchableOpacity onPress={() => setAddMembersVisible(false)} style={styles.promptButton}>
                <Text style={styles.promptButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={submitAddMembers}
                disabled={addMembersSaving || addMembersSelected.size === 0}
                style={[styles.promptButton, styles.promptButtonPrimary, (addMembersSaving || addMembersSelected.size === 0) && { opacity: 0.6 }]}
              >
                <Text style={styles.promptButtonText}>{addMembersSaving ? "Adding..." : "Add"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={groupInfoVisible} transparent animationType="fade" onRequestClose={() => setGroupInfoVisible(false)}>
        <View style={styles.promptBackdrop}>
          <View style={styles.promptCard}>
            <Text style={styles.promptTitle}>Edit Playlist</Text>
            <Text style={styles.editPlaylistLabel}>Playlist Name</Text>
            <TextInput
              value={groupInfoName}
              onChangeText={setGroupInfoName}
              placeholder="Name"
              placeholderTextColor="rgba(255,255,255,0.4)"
              style={styles.promptInput}
            />
            <Text style={styles.editPlaylistLabel}>Cover Image</Text>
            <TouchableOpacity style={styles.imagePickButton} onPress={pickGroupArtImage}>
              {groupInfoArtUri ? (
                <Image source={{ uri: groupInfoArtUri }} style={styles.imagePickPreview} />
              ) : (
                <Ionicons name="image-outline" size={22} color="rgba(255,255,255,0.5)" />
              )}
              <Text style={styles.imagePickText}>{groupInfoArtUri ? "Change Image" : "Choose Image"}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.imagePickButton}
              onPress={() => { setGroupInfoVisible(false); openAddMembers(); }}
            >
              <Ionicons name="person-add-outline" size={22} color="rgba(255,255,255,0.5)" />
              <Text style={styles.imagePickText}>Add friends</Text>
            </TouchableOpacity>
            <View style={styles.promptButtons}>
              <TouchableOpacity onPress={() => setGroupInfoVisible(false)} style={styles.promptButton}>
                <Text style={styles.promptButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={submitGroupInfo}
                disabled={groupInfoSaving}
                style={[styles.promptButton, styles.promptButtonPrimary, groupInfoSaving && { opacity: 0.6 }]}
              >
                <Text style={styles.promptButtonText}>{groupInfoSaving ? "Saving..." : "Save"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* New Playlist: Personal vs Group choice */}
      <Modal visible={createChoiceVisible} transparent animationType="fade" onRequestClose={() => setCreateChoiceVisible(false)}>
        <TouchableOpacity style={styles.promptBackdrop} activeOpacity={1} onPress={() => setCreateChoiceVisible(false)}>
          <View style={styles.promptCard}>
            <Text style={styles.promptTitle}>New Playlist</Text>
            <TouchableOpacity style={styles.choiceRow} onPress={choosePersonalPlaylist}>
              <View style={styles.choiceIconWrap}>
                <Ionicons name="person" size={18} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.choiceTitle}>Personal</Text>
                <Text style={styles.choiceSub}>Just for you, stored on this device</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.choiceRow} onPress={chooseGroupPlaylist}>
              <View style={[styles.choiceIconWrap, { backgroundColor: "rgba(30,215,96,0.15)" }]}>
                <Ionicons name="people" size={18} color="#1ED760" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.choiceTitle}>Group</Text>
                <Text style={styles.choiceSub}>Share with friends - everyone can add songs</Text>
              </View>
            </TouchableOpacity>
            <View style={styles.promptButtons}>
              <TouchableOpacity onPress={() => setCreateChoiceVisible(false)} style={styles.promptButton}>
                <Text style={styles.promptButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Group Playlist creation: name, then friend picker */}
      <Modal visible={groupCreateVisible} transparent animationType="fade" onRequestClose={() => setGroupCreateVisible(false)}>
        <View style={styles.promptBackdrop}>
          <View style={[styles.promptCard, { maxHeight: "75%" }]}>
            {groupCreateStep === "name" ? (
              <>
                <Text style={styles.promptTitle}>Name your group playlist</Text>
                <TextInput
                  value={groupName}
                  onChangeText={setGroupName}
                  placeholder="Playlist name"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  style={styles.promptInput}
                  autoFocus
                />
                <View style={styles.promptButtons}>
                  <TouchableOpacity onPress={() => setGroupCreateVisible(false)} style={styles.promptButton}>
                    <Text style={styles.promptButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => groupName.trim() && setGroupCreateStep("friends")}
                    style={[styles.promptButton, styles.promptButtonPrimary]}
                  >
                    <Text style={styles.promptButtonText}>Next</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.promptTitle}>Add friends (optional)</Text>
                {groupFriendsLoading ? (
                  <Text style={styles.emptyText}>Loading friends...</Text>
                ) : (
                  <FlatList onScroll={(e) => reportScrollY(e.nativeEvent.contentOffset.y)} scrollEventThrottle={32}
                    data={groupFriends}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={({ item }) => {
                      const checked = groupSelectedFriendIds.has(item.id);
                      return (
                        <TouchableOpacity
                          style={styles.addSongRow}
                          onPress={() => {
                            setGroupSelectedFriendIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(item.id)) next.delete(item.id);
                              else next.add(item.id);
                              return next;
                            });
                          }}
                        >
                          <View style={[styles.editCheckbox, checked && styles.editCheckboxChecked]}>
                            {checked && <Ionicons name="checkmark" size={14} color="#000" />}
                          </View>
                          <Text style={styles.addSongTitle}>{item.username}</Text>
                        </TouchableOpacity>
                      );
                    }}
                    ListEmptyComponent={<Text style={styles.emptyText}>No friends yet - you can still create the playlist and add friends later.</Text>}
                  />
                )}
                <View style={styles.promptButtons}>
                  <TouchableOpacity onPress={() => setGroupCreateStep("name")} style={styles.promptButton}>
                    <Text style={styles.promptButtonText}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={submitGroupPlaylist}
                    disabled={groupCreating}
                    style={[styles.promptButton, styles.promptButtonPrimary, groupCreating && { opacity: 0.6 }]}
                  >
                    <Text style={styles.promptButtonText}>{groupCreating ? "Creating..." : "Create"}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Add Songs to Playlist Picker */}
      <Modal visible={addSongsVisible} transparent animationType="fade" onRequestClose={() => setAddSongsVisible(false)}>
        <View style={styles.promptBackdrop}>
          <View style={[styles.promptCard, { maxHeight: "70%" }]}>
            <Text style={styles.promptTitle}>Add Songs</Text>
            <FlatList onScroll={(e) => reportScrollY(e.nativeEvent.contentOffset.y)} scrollEventThrottle={32}
              data={addSongsCandidates}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => {
                const checked = addSongsSelectedIds.has(item.id);
                return (
                  <TouchableOpacity
                    style={[styles.addSongRow, item.__alreadyAdded && styles.addSongRowDisabled]}
                    disabled={item.__alreadyAdded}
                    onPress={() => {
                      setAddSongsSelectedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(item.id)) next.delete(item.id);
                        else next.add(item.id);
                        return next;
                      });
                    }}
                  >
                    <View style={[styles.editCheckbox, checked && styles.editCheckboxChecked]}>
                      {checked && <Ionicons name="checkmark" size={14} color="#000" />}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[styles.addSongTitle, item.__alreadyAdded && styles.addSongTitleDisabled]}
                    >
                      {item.title}{item.__alreadyAdded ? " (already added)" : ""}
                    </Text>
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={<Text style={styles.emptyText}>No songs in your library yet.</Text>}
            />
            <View style={styles.promptButtons}>
              <TouchableOpacity onPress={() => setAddSongsVisible(false)} style={styles.promptButton}>
                <Text style={styles.promptButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  if (selectedPlaylist) {
                    for (const id of addSongsSelectedIds) {
                      await addTrackToPlaylist(selectedPlaylist.id, id);
                    }
                  }
                  setAddSongsVisible(false);
                  loadAll();
                }}
                style={[styles.promptButton, styles.promptButtonPrimary]}
              >
                <Text style={styles.promptButtonText}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </>
  );
}
