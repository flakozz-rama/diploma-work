package com.aigympro.backend.i18n;

import org.springframework.lang.Nullable;

import java.util.Locale;

public final class LocaleSupport {

    private LocaleSupport() {}

    public static final Locale DEFAULT_LOCALE = Locale.forLanguageTag("ru");

    public static Locale normalize(@Nullable Locale locale) {
        if (locale == null) return DEFAULT_LOCALE;
        // Map non-standard "kz" to proper Kazakh language code "kk".
        if ("kz".equalsIgnoreCase(locale.getLanguage())) {
            return Locale.forLanguageTag("kk");
        }
        return locale;
    }
}

