package com.aigympro.backend.config;

import com.aigympro.backend.i18n.LocaleSupport;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.MessageSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.support.ReloadableResourceBundleMessageSource;
import org.springframework.web.servlet.LocaleResolver;
import org.springframework.web.servlet.i18n.AcceptHeaderLocaleResolver;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;

@Configuration
public class I18nConfig {

    @Bean
    public MessageSource messageSource() {
        ReloadableResourceBundleMessageSource ms = new ReloadableResourceBundleMessageSource();
        ms.setBasename("classpath:messages");
        ms.setDefaultEncoding(StandardCharsets.UTF_8.name());
        ms.setFallbackToSystemLocale(false);
        ms.setDefaultLocale(LocaleSupport.DEFAULT_LOCALE);
        return ms;
    }

    @Bean
    public LocaleResolver localeResolver() {
        return new AcceptHeaderLocaleResolver() {
            {
                setDefaultLocale(LocaleSupport.DEFAULT_LOCALE);
                setSupportedLocales(List.of(
                    Locale.forLanguageTag("ru"),
                    Locale.forLanguageTag("en"),
                    Locale.forLanguageTag("kk"),
                    Locale.forLanguageTag("kz") // non-standard but used by clients
                ));
            }

            @Override
            public Locale resolveLocale(HttpServletRequest request) {
                // Allow explicit X-Lang override (preferred in mobile / clients).
                String xLang = request.getHeader("X-Lang");
                if (xLang != null && !xLang.isBlank()) {
                    return LocaleSupport.normalize(Locale.forLanguageTag(xLang.trim()));
                }
                Locale base = super.resolveLocale(request);
                return LocaleSupport.normalize(base);
            }
        };
    }
}

