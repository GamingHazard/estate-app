import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  Image,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Picker } from "@react-native-picker/picker";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";

import { useTheme } from "../../../shared/theme/ThemeContext";
import { useAuth } from "../AuthContext";
import { RegisterInput, UserRole } from "../authTypes";
import { apiRequest } from "../../../shared/queryClient";
import { useQuery } from "@tanstack/react-query";
import TermsAndConditions from "../../settings/Terms&Conditions";

type AuthScreenType = "login" | "register" | "terms" | "verify" | "recovery";

const formatDateOfBirth = (date: Date) =>
  `${String(date.getDate()).padStart(2, "0")}/${String(
    date.getMonth() + 1,
  ).padStart(2, "0")}/${date.getFullYear()}`;

interface AuthScreensProps {
  // Add props here if needed
}

const LoginForm: React.FC<{ colors: any; onForgotPassword: () => void }> = ({
  colors,
  onForgotPassword,
}) => {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedInput, setFocusedInput] = useState<string | null>(null);
  const { login, isLoading } = useAuth();
  const { theme } = useTheme();

  const handleLogin = async () => {
    setError("");
    const result = await login({
      identifier: identifier.trim(),
      password: password.trim(),
    });
    if (!result.success) {
      setError(result.message);
    }
  };

  const styles = StyleSheet.create({
    formContainer: {
      width: "100%",
      borderRadius: 20,
      padding: 20,
      backgroundColor: colors.card,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 3.84,
      elevation: 5,
    },
    logo: {
      width: "40%",
      height: undefined,
      aspectRatio: 1,
      alignSelf: "center",
      marginBottom: 30,
    },
    formTitle: {
      fontSize: 28,
      fontWeight: "bold",
      marginBottom: 25,
      textAlign: "center",
      color: colors.text,
    },
    description: {
      fontSize: 15,
      color: colors.textMuted,
      marginBottom: 25,
      textAlign: "center",
      lineHeight: 22,
    },
    inputContainer: {
      marginBottom: 20,
    },
    inputLabel: {
      fontSize: 14,
      color: colors.textMuted,
      marginBottom: 8,
      marginLeft: 4,
    },
    input: {
      backgroundColor: colors.background,
      padding: 15,
      borderRadius: 12,
      fontSize: 16,
      borderWidth: 1,
      borderColor: colors.border,
      color: colors.text,
    },
    inputFocused: {
      borderColor: colors.primary,
      backgroundColor: colors.background,
    },
    button: {
      marginTop: 15,
      overflow: "hidden",
      borderRadius: 12,
    },
    gradientButton: {
      padding: 16,
      alignItems: "center",
    },
    buttonText: {
      color: "#fff",
      fontSize: 16,
      fontWeight: "600",
    },
    socialButtonsContainer: {
      marginTop: 25,
      flexDirection: "row",
      justifyContent: "center",
      gap: 15,
    },
    socialButton: {
      width: 50,
      height: 50,
      borderRadius: 25,
      backgroundColor: colors.card,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.1,
      shadowRadius: 3.84,
      elevation: 5,
    },
    forgotPassword: {
      marginTop: 15,
      alignSelf: "flex-end",
    },
    forgotPasswordText: {
      color: "#4A90E2",
      fontSize: 14,
    },
    divider: {
      flexDirection: "row",
      alignItems: "center",
      marginVertical: 25,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.border,
    },
    dividerText: {
      marginHorizontal: 10,
      color: colors.textMuted,
      fontSize: 14,
    },
    errorText: {
      color: colors.error,
      fontSize: 12,
      marginTop: 5,
      marginLeft: 4,
    },
  });

  return (
    <View style={styles.formContainer}>
      <Image
        source={
          theme === "light"
            ? require("../../../../assets/logo-light.png")
            : require("../../../../assets/logo-dark.png")
        }
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.formTitle}>Property Fit</Text>
      <Text style={styles.description}>Sign in to continue</Text>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Email, Phone, or Username</Text>
        <TextInput
          style={[
            styles.input,
            focusedInput === "email" && styles.inputFocused,
          ]}
          placeholder="Enter your email, phone, or username"
          placeholderTextColor={colors.textMuted}
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          onFocus={() => setFocusedInput("email")}
          onBlur={() => setFocusedInput(null)}
        />
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Password</Text>
        <View>
          <TextInput
            style={[
              styles.input,
              focusedInput === "password" && styles.inputFocused,
            ]}
            placeholder="Enter your password"
            placeholderTextColor={colors.textMuted}
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            secureTextEntry={!showPassword}
            onFocus={() => setFocusedInput("password")}
            onBlur={() => setFocusedInput(null)}
          />
          <TouchableOpacity
            style={{ position: "absolute", right: 15, top: 15 }}
            onPress={() => setShowPassword(!showPassword)}
          >
            <MaterialIcons
              name={showPassword ? "visibility" : "visibility-off"}
              size={24}
              color="#666"
            />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity
        style={styles.forgotPassword}
        onPress={onForgotPassword}
      >
        <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.button}
        onPress={handleLogin}
        disabled={isLoading}
      >
        <LinearGradient
          colors={["#4A90E2", "#357ABD"]}
          style={styles.gradientButton}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.buttonText}>
            {isLoading ? "Signing In..." : "Sign In"}
          </Text>
        </LinearGradient>
      </TouchableOpacity>

      {/* <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or continue with</Text>
        <View style={styles.dividerLine} />
      </View> */}

      {/* <View style={styles.socialButtonsContainer}>
        <TouchableOpacity style={styles.socialButton}>
          <MaterialIcons name="facebook" size={24} color="#1877F2" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.socialButton}>
          <MaterialIcons name="email" size={24} color="#DB4437" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.socialButton}>
          <MaterialIcons name="phone" size={24} color="#000000" />
        </TouchableOpacity>
      </View> */}
    </View>
  );
};

const RegistrationForm: React.FC<{
  colors: any;
  onOpenTerms: () => void;
}> = ({ colors, onOpenTerms }) => {
  const { register, isLoading } = useAuth();
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    dateOfBirth: "",
    gender: "male",
    role: "user" as UserRole,
    nin: "",
    contact: "",
    email: "",
    password: "",
    confirmPassword: "",
    acceptedTerms: false,
  });
  const [focusedInput, setFocusedInput] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dateOfBirthPickerValue, setDateOfBirthPickerValue] = useState(
    new Date(),
  );
  const [registrationError, setRegistrationError] = useState("");

  const handleRegister = async () => {
    setRegistrationError("");
    if (!formData.acceptedTerms) {
      setRegistrationError(
        "You must accept the Terms & Conditions to create an account.",
      );
      return;
    }

    const password = formData.password.trim();
    const confirmPassword = formData.confirmPassword.trim();

    if (
      !formData.firstName.trim() ||
      !formData.lastName.trim() ||
      !formData.email.trim() ||
      !formData.contact.trim() ||
      !password
    ) {
      setRegistrationError("Please complete all required fields.");
      return;
    }

    if (password !== confirmPassword) {
      setRegistrationError("Passwords do not match.");
      return;
    }

    try {
      const registrationData: RegisterInput = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        password,
        role: formData.role,
        phone: formData.contact.trim(),
        dob: formData.dateOfBirth.trim(),
        gender: formData.gender,
        acceptedTerms: formData.acceptedTerms,
        ...(formData.role !== "user" ? { nin: formData.nin.trim() } : {}),
      };

      const result = await register(registrationData);
      if (!result.success) {
        setRegistrationError(result.message);
        return;
      }

      setFormData({
        firstName: "",
        lastName: "",
        dateOfBirth: "",
        gender: "male",
        role: "user" as UserRole,
        nin: "",
        contact: "",
        email: "",
        password: "",
        confirmPassword: "",
        acceptedTerms: false,
      });
      setDateOfBirthPickerValue(new Date());
      setShowDatePicker(false);

    } catch (error) {
      setRegistrationError(
        error instanceof Error
          ? error.message
          : "Unable to complete registration. Please try again.",
      );
    }
  };

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleDateOfBirthChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date,
  ) => {
    if (event.type === "set" && selectedDate) {
      setDateOfBirthPickerValue(selectedDate);
      updateField("dateOfBirth", formatDateOfBirth(selectedDate));
    }

    if (Platform.OS === "android" || event.type === "dismissed") {
      setShowDatePicker(false);
      setFocusedInput(null);
    }
  };

  const styles = StyleSheet.create({
    formContainer: {
      width: "100%",
      borderRadius: 20,
      padding: 20,
      backgroundColor: colors.card,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 3.84,
      elevation: 5,
    },
    formTitle: {
      fontSize: 28,
      fontWeight: "bold",
      marginBottom: 25,
      textAlign: "center",
      color: colors.text,
    },
    description: {
      fontSize: 15,
      color: colors.textMuted,
      marginBottom: 25,
      textAlign: "center",
      lineHeight: 22,
    },
    inputContainer: {
      marginBottom: 20,
    },
    inputLabel: {
      fontSize: 14,
      color: colors.textMuted,
      marginBottom: 8,
      marginLeft: 4,
    },
    input: {
      backgroundColor: colors.background,
      padding: 15,
      borderRadius: 12,
      fontSize: 16,
      borderWidth: 1,
      borderColor: colors.border,
      color: colors.text,
    },
    inputFocused: {
      borderColor: colors.primary,
      backgroundColor: colors.background,
    },
    button: {
      marginTop: 15,
      overflow: "hidden",
      borderRadius: 12,
    },
    gradientButton: {
      padding: 16,
      alignItems: "center",
    },
    buttonText: {
      color: "#fff",
      fontSize: 16,
      fontWeight: "600",
    },
    socialButtonsContainer: {
      marginTop: 25,
      flexDirection: "row",
      justifyContent: "center",
      gap: 15,
    },
    socialButton: {
      width: 50,
      height: 50,
      borderRadius: 25,
      backgroundColor: colors.card,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.1,
      shadowRadius: 3.84,
      elevation: 5,
    },
    divider: {
      flexDirection: "row",
      alignItems: "center",
      marginVertical: 25,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.border,
    },
    dividerText: {
      marginHorizontal: 10,
      color: colors.textMuted,
      fontSize: 14,
    },
    errorText: {
      color: colors.error,
      fontSize: 12,
      marginTop: 5,
      marginLeft: 4,
    },
    termsRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 4,
    },
    termsCheckbox: {
      padding: 4,
      marginRight: 8,
    },
    termsText: {
      flex: 1,
      color: colors.text,
      fontSize: 14,
      lineHeight: 20,
    },
    termsLink: {
      color: colors.primary,
      fontWeight: "600",
      textDecorationLine: "underline",
    },
    termsHint: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 4,
      marginLeft: 40,
    },
    disabledButton: {
      opacity: 0.6,
    },
  });

  return (
    <View style={styles.formContainer}>
      <Text style={styles.formTitle}>Create Account</Text>
      <Text style={styles.description}>
        Fill in your details to get started
      </Text>
      {registrationError ? (
        <Text style={styles.errorText}>{registrationError}</Text>
      ) : null}

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>First Name</Text>
        <TextInput
          style={[
            styles.input,
            focusedInput === "firstName" && styles.inputFocused,
          ]}
          placeholder="Enter your first name"
          placeholderTextColor={colors.textMuted}
          value={formData.firstName}
          onChangeText={(value) => updateField("firstName", value)}
          onFocus={() => setFocusedInput("firstName")}
          onBlur={() => setFocusedInput(null)}
        />
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Last Name</Text>
        <TextInput
          style={[
            styles.input,
            focusedInput === "lastName" && styles.inputFocused,
          ]}
          placeholder="Enter your last name"
          placeholderTextColor={colors.textMuted}
          value={formData.lastName}
          onChangeText={(value) => updateField("lastName", value)}
          onFocus={() => setFocusedInput("lastName")}
          onBlur={() => setFocusedInput(null)}
        />
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Date of Birth</Text>
        <TouchableOpacity
          style={[
            styles.input,
            focusedInput === "dateOfBirth" && styles.inputFocused,
          ]}
          onPress={() => {
            setFocusedInput("dateOfBirth");
            setShowDatePicker(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Choose date of birth"
        >
          <Text
            style={{
              color: formData.dateOfBirth ? colors.text : colors.textMuted,
              fontSize: 16,
            }}
          >
            {formData.dateOfBirth || "Select your date of birth"}
          </Text>
        </TouchableOpacity>
        {showDatePicker && (
          <View>
            <DateTimePicker
              value={dateOfBirthPickerValue}
              mode="date"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              maximumDate={new Date()}
              onChange={handleDateOfBirthChange}
            />
            {Platform.OS === "ios" && (
              <TouchableOpacity
                onPress={() => {
                  setShowDatePicker(false);
                  setFocusedInput(null);
                }}
                accessibilityRole="button"
                style={{ alignSelf: "flex-end", padding: 12 }}
              >
                <Text style={{ color: colors.primary, fontWeight: "600" }}>
                  Done
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Gender</Text>
        <View
          style={{
            backgroundColor: colors.background,
            // padding: 15,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Picker
            selectedValue={formData.gender}
            onValueChange={(value: string) => updateField("gender", value)}
            style={{ color: colors.text, height: 50 }}
          >
            <Picker.Item label="Male" value="male" />
            <Picker.Item label="Female" value="female" />
            <Picker.Item label="Other" value="other" />
          </Picker>
        </View>
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Account Type</Text>
        <View
          style={{
            backgroundColor: colors.background,
            // padding: 15,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Picker
            selectedValue={formData.role}
            onValueChange={(value: UserRole) => {
              updateField("role", value);
              if (value === "user") {
                updateField("nin", "");
              }
            }}
            style={{ color: colors.text }}
          >
            <Picker.Item label="Me" value="user" />
            <Picker.Item label="Landlord" value="landlord" />
            <Picker.Item label="Property Manager" value="propertyManager" />
          </Picker>
        </View>
      </View>

      {formData.role !== "user" && (
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>National ID Number (NIN)</Text>
          <TextInput
            style={[
              styles.input,
              focusedInput === "nin" && styles.inputFocused,
            ]}
            placeholder="Enter your NIN"
            placeholderTextColor={colors.textMuted}
            value={formData.nin}
            onChangeText={(value) => updateField("nin", value)}
            onFocus={() => setFocusedInput("nin")}
            onBlur={() => setFocusedInput(null)}
          />
        </View>
      )}

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Contact Number</Text>
        <TextInput
          style={[
            styles.input,
            focusedInput === "contact" && styles.inputFocused,
          ]}
          placeholder="Enter your phone number"
          placeholderTextColor={colors.textMuted}
          value={formData.contact}
          onChangeText={(value) => updateField("contact", value)}
          keyboardType="phone-pad"
          onFocus={() => setFocusedInput("contact")}
          onBlur={() => setFocusedInput(null)}
        />
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Email Address</Text>
        <TextInput
          style={[
            styles.input,
            focusedInput === "email" && styles.inputFocused,
          ]}
          placeholder="Enter your email"
          placeholderTextColor={colors.textMuted}
          value={formData.email}
          onChangeText={(value) => updateField("email", value)}
          keyboardType="email-address"
          autoCapitalize="none"
          onFocus={() => setFocusedInput("email")}
          onBlur={() => setFocusedInput(null)}
        />
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Password</Text>
        <View>
          <TextInput
            style={[
              styles.input,
              focusedInput === "password" && styles.inputFocused,
            ]}
            placeholder="Create a password"
            placeholderTextColor={colors.textMuted}
            value={formData.password}
            onChangeText={(value) => updateField("password", value)}
            autoCapitalize="none"
            secureTextEntry={!showPassword}
            onFocus={() => setFocusedInput("password")}
            onBlur={() => setFocusedInput(null)}
          />
          <TouchableOpacity
            style={{ position: "absolute", right: 15, top: 15 }}
            onPress={() => setShowPassword(!showPassword)}
          >
            <MaterialIcons
              name={showPassword ? "visibility" : "visibility-off"}
              size={24}
              color="#666"
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Confirm Password</Text>
        <View>
          <TextInput
            style={[
              styles.input,
              focusedInput === "confirmPassword" && styles.inputFocused,
            ]}
            placeholder="Confirm your password"
            placeholderTextColor={colors.textMuted}
            value={formData.confirmPassword}
            onChangeText={(value) => updateField("confirmPassword", value)}
            autoCapitalize="none"
            secureTextEntry={!showConfirmPassword}
            onFocus={() => setFocusedInput("confirmPassword")}
            onBlur={() => setFocusedInput(null)}
          />
          <TouchableOpacity
            style={{ position: "absolute", right: 15, top: 15 }}
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
          >
            <MaterialIcons
              name={showConfirmPassword ? "visibility" : "visibility-off"}
              size={24}
              color="#666"
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.termsRow}>
        <TouchableOpacity
          style={styles.termsCheckbox}
          onPress={() =>
            setFormData((previous) => ({
              ...previous,
              acceptedTerms: !previous.acceptedTerms,
            }))
          }
          accessibilityRole="checkbox"
          accessibilityState={{ checked: formData.acceptedTerms }}
          accessibilityLabel="Accept the Terms and Conditions"
        >
          <MaterialIcons
            name={
              formData.acceptedTerms
                ? "check-box"
                : "check-box-outline-blank"
            }
            size={24}
            color={formData.acceptedTerms ? colors.primary : colors.textMuted}
          />
        </TouchableOpacity>
        <Text style={styles.termsText}>
          I agree to the{" "}
          <Text
            style={styles.termsLink}
            accessibilityRole="link"
            onPress={onOpenTerms}
          >
            Terms & Conditions
          </Text>
          .
        </Text>
      </View>
      {!formData.acceptedTerms ? (
        <Text style={styles.termsHint}>
          Accept the terms to enable account creation.
        </Text>
      ) : null}

      <TouchableOpacity
        style={[
          styles.button,
          (!formData.acceptedTerms || isLoading) && styles.disabledButton,
        ]}
        onPress={handleRegister}
        disabled={isLoading || !formData.acceptedTerms}
      >
        <LinearGradient
          colors={["#4A90E2", "#357ABD"]}
          style={styles.gradientButton}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.buttonText}>
            {isLoading ? "Creating Account..." : "Create Account"}
          </Text>
        </LinearGradient>
      </TouchableOpacity>

      {/* <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or sign up with</Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={styles.socialButtonsContainer}>
        <TouchableOpacity style={styles.socialButton}>
          <MaterialIcons name="facebook" size={24} color="#1877F2" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.socialButton}>
          <MaterialIcons name="mail" size={24} color="#DB4437" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.socialButton}>
          <MaterialIcons name="phone" size={24} color="#000000" />
        </TouchableOpacity>
      </View> */}
    </View>
  );
};

const EmailVerificationForm: React.FC<{ colors: any }> = ({ colors }) => {
  const [verificationCode, setVerificationCode] = useState("");
  const [focusedInput, setFocusedInput] = useState<string | null>(null);

  const handleVerification = () => {
    // Implement verification logic here
    console.log("Verify:", { verificationCode });
  };

  const handleResendCode = () => {
    // Implement resend code logic here
    console.log("Resending verification code");
  };

  const styles = StyleSheet.create({
    formContainer: {
      width: "100%",
      borderRadius: 20,
      padding: 20,
      backgroundColor: colors.card,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 3.84,
      elevation: 5,
    },
    formTitle: {
      fontSize: 28,
      fontWeight: "bold",
      marginBottom: 25,
      textAlign: "center",
      color: colors.text,
    },
    description: {
      fontSize: 15,
      color: colors.textMuted,
      marginBottom: 25,
      textAlign: "center",
      lineHeight: 22,
    },
    inputContainer: {
      marginBottom: 20,
    },
    inputLabel: {
      fontSize: 14,
      color: colors.textMuted,
      marginBottom: 8,
      marginLeft: 4,
    },
    input: {
      backgroundColor: colors.background,
      padding: 15,
      borderRadius: 12,
      fontSize: 16,
      borderWidth: 1,
      borderColor: colors.border,
      color: colors.text,
    },
    inputFocused: {
      borderColor: colors.primary,
      backgroundColor: colors.background,
    },
    button: {
      marginTop: 15,
      overflow: "hidden",
      borderRadius: 12,
    },
    gradientButton: {
      padding: 16,
      alignItems: "center",
    },
    buttonText: {
      color: "#fff",
      fontSize: 16,
      fontWeight: "600",
    },
  });

  return (
    <View style={styles.formContainer}>
      <MaterialIcons
        name="verified-user"
        size={60}
        color="#4A90E2"
        style={{ alignSelf: "center", marginBottom: 20 }}
      />
      <Text style={styles.formTitle}>Verify Your Email</Text>
      <Text style={styles.description}>
        We have sent a verification code to your email address. Please enter the
        code below to verify your account.
      </Text>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Verification Code</Text>
        <TextInput
          style={[
            styles.input,
            focusedInput === "verificationCode" && styles.inputFocused,
          ]}
          placeholder="Enter 6-digit code"
          placeholderTextColor={colors.textMuted}
          value={verificationCode}
          onChangeText={setVerificationCode}
          keyboardType="number-pad"
          maxLength={6}
          onFocus={() => setFocusedInput("verificationCode")}
          onBlur={() => setFocusedInput(null)}
        />
      </View>

      <TouchableOpacity style={styles.button} onPress={handleVerification}>
        <LinearGradient
          colors={["#4A90E2", "#357ABD"]}
          style={styles.gradientButton}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.buttonText}>Verify Email</Text>
        </LinearGradient>
      </TouchableOpacity>

      <TouchableOpacity
        style={{ marginTop: 20, alignItems: "center" }}
        onPress={handleResendCode}
      >
        <Text style={{ color: "#4A90E2", fontSize: 14 }}>
          Didn't receive the code? Resend
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const AccountRecoveryForm: React.FC<{
  colors: any;
  onBackToLogin: () => void;
}> = ({ colors, onBackToLogin }) => {
  const [step, setStep] = useState<"request" | "verify" | "reset">("request");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [focusedInput, setFocusedInput] = useState<string | null>(null);
  const { colors: themeColors } = useTheme();

  const resetFeedback = () => {
    setStatusMessage("");
    setErrorMessage("");
  };

  const handleRequestCode = async () => {
    resetFeedback();

    if (!email.trim()) {
      setErrorMessage("Please enter your email");
      return;
    }

    try {
      setIsSubmitting(true);
      const response = await apiRequest(
        "POST",
        "/auth/password-reset/request",
        {
          email,
        },
      );
      const result = await response.json();

      if (!result?.success) {
        throw new Error(result?.message || "Unable to send the reset code");
      }

      setStatusMessage(
        result.message || "A reset code has been sent to your email.",
      );
      setStep("verify");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to send the reset code.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyCode = async () => {
    resetFeedback();

    if (!otpCode.trim()) {
      setErrorMessage("Please enter the 6-digit code");
      return;
    }

    try {
      setIsSubmitting(true);
      const response = await apiRequest("POST", "/auth/password-reset/verify", {
        email,
        code: otpCode,
      });
      const result = await response.json();

      if (!result?.success) {
        throw new Error(result?.message || "The reset code is invalid");
      }

      setStatusMessage(result.message || "Code verified successfully.");
      setStep("reset");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to validate the code.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    resetFeedback();

    if (!password.trim() || !confirmPassword.trim()) {
      setErrorMessage("Please enter and confirm your new password");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }

    try {
      setIsSubmitting(true);
      const response = await apiRequest("POST", "/auth/password-reset/reset", {
        email,
        code: otpCode,
        password,
      });
      const result = await response.json();

      if (!result?.success) {
        throw new Error(result?.message || "Unable to reset your password");
      }

      setStatusMessage(result.message || "Password reset successful.");
      setPassword("");
      setConfirmPassword("");
      setOtpCode("");
      setTimeout(() => onBackToLogin(), 1200);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to reset your password.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderRequestStep = () => (
    <>
      <Text style={styles.formTitle}>Reset Password</Text>
      <Text style={styles.description}>
        Don&apos;t worry! It happens. Please enter the email address associated
        with your account.
      </Text>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Email Address</Text>
        <TextInput
          style={[
            styles.input,
            focusedInput === "email" && styles.inputFocused,
          ]}
          placeholder="Enter your email"
          placeholderTextColor={colors.textMuted}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          onFocus={() => setFocusedInput("email")}
          onBlur={() => setFocusedInput(null)}
        />
      </View>

      {statusMessage ? (
        <Text style={styles.successText}>{statusMessage}</Text>
      ) : null}
      {errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : null}

      <TouchableOpacity
        style={styles.button}
        onPress={handleRequestCode}
        disabled={isSubmitting}
      >
        <LinearGradient
          colors={[colors.primary, colors.secondary]}
          style={styles.gradientButton}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.buttonText}>
            {isSubmitting ? "Sending code..." : "Send Reset Code"}
          </Text>
        </LinearGradient>
      </TouchableOpacity>
    </>
  );

  const renderVerifyStep = () => (
    <>
      <Text style={styles.formTitle}>Verify Your Code</Text>
      <Text style={styles.description}>
        We have sent a 6-digit code to {email}. Enter it below to continue.
      </Text>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Verification Code</Text>
        <TextInput
          style={[styles.input, focusedInput === "otp" && styles.inputFocused]}
          placeholder="Enter 6-digit code"
          placeholderTextColor={colors.textMuted}
          value={otpCode}
          onChangeText={setOtpCode}
          keyboardType="number-pad"
          maxLength={6}
          onFocus={() => setFocusedInput("otp")}
          onBlur={() => setFocusedInput(null)}
        />
      </View>

      {statusMessage ? (
        <Text style={styles.successText}>{statusMessage}</Text>
      ) : null}
      {errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : null}

      <TouchableOpacity
        style={styles.button}
        onPress={handleVerifyCode}
        disabled={isSubmitting}
      >
        <LinearGradient
          colors={[colors.primary, colors.secondary]}
          style={styles.gradientButton}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.buttonText}>
            {isSubmitting ? "Verifying..." : "Verify Code"}
          </Text>
        </LinearGradient>
      </TouchableOpacity>

      <TouchableOpacity
        style={{ marginTop: 20, alignItems: "center" }}
        onPress={handleRequestCode}
      >
        <Text style={{ color: "#4A90E2", fontSize: 14 }}>
          {isSubmitting ? "Sending..." : "Resend code"}
        </Text>
      </TouchableOpacity>
    </>
  );

  const renderResetStep = () => (
    <>
      <Text style={styles.formTitle}>Create New Password</Text>
      <Text style={styles.description}>
        Choose a new password for your account.
      </Text>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>New Password</Text>
        <View>
          <TextInput
            style={[
              styles.input,
              focusedInput === "newPassword" && styles.inputFocused,
            ]}
            placeholder="Enter new password"
            placeholderTextColor={colors.textMuted}
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            secureTextEntry={!showPassword}
            onFocus={() => setFocusedInput("newPassword")}
            onBlur={() => setFocusedInput(null)}
          />
          <TouchableOpacity
            style={{ position: "absolute", right: 15, top: 15 }}
            onPress={() => setShowPassword(!showPassword)}
          >
            <MaterialIcons
              name={showPassword ? "visibility" : "visibility-off"}
              size={24}
              color="#666"
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Confirm New Password</Text>
        <View>
          <TextInput
            style={[
              styles.input,
              focusedInput === "confirmPassword" && styles.inputFocused,
            ]}
            placeholder="Confirm new password"
            placeholderTextColor={colors.textMuted}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            autoCapitalize="none"
            secureTextEntry={!showConfirmPassword}
            onFocus={() => setFocusedInput("confirmPassword")}
            onBlur={() => setFocusedInput(null)}
          />
          <TouchableOpacity
            style={{ position: "absolute", right: 15, top: 15 }}
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
          >
            <MaterialIcons
              name={showConfirmPassword ? "visibility" : "visibility-off"}
              size={24}
              color="#666"
            />
          </TouchableOpacity>
        </View>
      </View>

      {statusMessage ? (
        <Text style={styles.successText}>{statusMessage}</Text>
      ) : null}
      {errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : null}

      <TouchableOpacity
        style={styles.button}
        onPress={handleResetPassword}
        disabled={isSubmitting}
      >
        <LinearGradient
          colors={[colors.primary, colors.secondary]}
          style={styles.gradientButton}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.buttonText}>
            {isSubmitting ? "Updating..." : "Update Password"}
          </Text>
        </LinearGradient>
      </TouchableOpacity>
    </>
  );

  const styles = StyleSheet.create({
    formContainer: {
      width: "100%",
      borderRadius: 20,
      padding: 20,
      backgroundColor: colors.card,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 3.84,
      elevation: 5,
    },
    formTitle: {
      fontSize: 28,
      fontWeight: "bold",
      marginBottom: 25,
      textAlign: "center",
      color: colors.text,
    },
    description: {
      fontSize: 15,
      color: colors.textMuted,
      marginBottom: 25,
      textAlign: "center",
      lineHeight: 22,
    },
    inputContainer: {
      marginBottom: 20,
    },
    inputLabel: {
      fontSize: 14,
      color: colors.textMuted,
      marginBottom: 8,
      marginLeft: 4,
    },
    input: {
      backgroundColor: colors.background,
      padding: 15,
      borderRadius: 12,
      fontSize: 16,
      borderWidth: 1,
      borderColor: colors.border,
      color: colors.text,
    },
    inputFocused: {
      borderColor: colors.primary,
      backgroundColor: colors.background,
    },
    button: {
      marginTop: 15,
      overflow: "hidden",
      borderRadius: 12,
    },
    gradientButton: {
      padding: 16,
      alignItems: "center",
    },
    buttonText: {
      color: "#fff",
      fontSize: 16,
      fontWeight: "600",
    },
    divider: {
      flexDirection: "row",
      alignItems: "center",
      marginVertical: 25,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.border,
    },
    dividerText: {
      marginHorizontal: 10,
      color: colors.textMuted,
      fontSize: 14,
    },
    successText: {
      color: "#16a34a",
      fontSize: 12,
      marginTop: 5,
      marginLeft: 4,
    },
    errorText: {
      color: colors.error,
      fontSize: 12,
      marginTop: 5,
      marginLeft: 4,
    },
  });

  return (
    <View style={styles.formContainer}>
      <MaterialIcons
        name="lock-outline"
        size={60}
        color={themeColors.text}
        style={{ alignSelf: "center", marginBottom: 20 }}
      />
      {step === "request" && renderRequestStep()}
      {step === "verify" && renderVerifyStep()}
      {step === "reset" && renderResetStep()}

      <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <TouchableOpacity
        style={{ marginTop: 10, alignItems: "center" }}
        onPress={onBackToLogin}
      >
        <Text style={{ color: "#4A90E2", fontSize: 14 }}>
          Remember your password? Login
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const AuthScreens: React.FC<AuthScreensProps> = () => {
  const [activeScreen, setActiveScreen] = useState<AuthScreenType>("login");
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { continueAsGuest } = useAuth();
  const { width } = useWindowDimensions();

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      paddingTop: insets.top,
    },
    scrollContainer: {
      flexGrow: 1,
      width: "100%",
      maxWidth: 600,
      alignSelf: "center",
      paddingHorizontal: width < 360 ? 12 : 20,
      paddingTop: 16,
      paddingBottom: 24 + insets.bottom,
    },
    tabContainer: {
      flexDirection: "row",
      marginBottom: 30,
      borderRadius: 15,
      padding: 8,
      shadowColor: "#000",
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.1,
      shadowRadius: 3.84,
      elevation: 5,
    },
    tab: {
      flex: 1,
      paddingVertical: 12,
      alignItems: "center",
      borderRadius: 12,
      marginHorizontal: 4,
    },
    tabText: {
      fontSize: 15,
      fontWeight: "600",
    },
    guestLink: {
      alignItems: "center",
      paddingVertical: 16,
    },
    guestLinkText: {
      color: colors.primary,
      fontSize: 15,
      fontWeight: "600",
    },
  });

  const renderForm = () => {
    switch (activeScreen) {
      case "login":
        return (
          <LoginForm
            colors={colors}
            onForgotPassword={() => setActiveScreen("recovery")}
          />
        );
      case "register":
        return (
          <RegistrationForm
            colors={colors}
            onOpenTerms={() => setActiveScreen("terms")}
          />
        );
      case "terms":
        return null;
      case "verify":
        return <EmailVerificationForm colors={colors} />;
      case "recovery":
        return (
          <AccountRecoveryForm
            colors={colors}
            onBackToLogin={() => setActiveScreen("login")}
          />
        );
    }
  };

  if (activeScreen === "terms") {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <TermsAndConditions onBack={() => setActiveScreen("register")} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={insets.top}
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === "ios" ? "interactive" : "on-drag"
          }
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.tabContainer, { backgroundColor: colors.card }]}>
            <TouchableOpacity
              style={[
                styles.tab,
                activeScreen === "login" && { backgroundColor: colors.text },
              ]}
              onPress={() => setActiveScreen("login")}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color: activeScreen === "login" ? colors.card : colors.text,
                  },
                ]}
              >
                Login
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tab,
                activeScreen === "register" && { backgroundColor: colors.text },
              ]}
              onPress={() => setActiveScreen("register")}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color:
                      activeScreen === "register" ? colors.card : colors.text,
                  },
                ]}
              >
                Register
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tab,
                activeScreen === "recovery" && { backgroundColor: colors.text },
              ]}
              onPress={() => setActiveScreen("recovery")}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color:
                      activeScreen === "recovery" ? colors.card : colors.text,
                  },
                ]}
              >
                Recovery
              </Text>
            </TouchableOpacity>
          </View>
          <View style={{ width: "100%", maxWidth: 520, alignSelf: "center" }}>
            {renderForm()}
          </View>
          <TouchableOpacity style={styles.guestLink} onPress={continueAsGuest}>
            <Text style={styles.guestLinkText}>
              Continue without signing in
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};
export default AuthScreens;
