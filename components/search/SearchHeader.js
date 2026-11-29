import React from "react";
import { View, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function SearchHeader({ query, setQuery, onSearch, showSuggest, setShowSuggest }) {
  return (
    <View style={s.container}>
      <View style={s.inputWrap}>
        <Ionicons name="search" size={20} color="#8B3DFF" style={s.searchIcon} />
        <TextInput
          style={s.input}
          placeholder="Search songs, artists, videos, or moods..."
          placeholderTextColor="rgba(244,240,250,0.4)"
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setShowSuggest(true);
          }}
          onSubmitEditing={() => onSearch()}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {query.length > 0 ? (
          <TouchableOpacity
            style={s.clearBtn}
            onPress={() => {
              setQuery("");
              setShowSuggest(false);
            }}
            accessibilityLabel="Clear search query"
            accessibilityRole="button"
          >
            <Ionicons name="close-circle" size={18} color="#9A90AD" />
          </TouchableOpacity>
        ) : null}
      </View>
      <TouchableOpacity
        style={s.goBtn}
        onPress={() => onSearch()}
        accessibilityLabel="Search"
        accessibilityRole="button"
      >
        <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  inputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(24,19,34,0.85)",
    borderWidth: 1,
    borderColor: "rgba(139,61,255,0.3)",
    borderRadius: 16,
    paddingHorizontal: 12,
    height: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    color: "#F4F0FA",
    fontSize: 15,
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 6,
  },
  goBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#8B3DFF",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
    shadowColor: "#8B3DFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
});
