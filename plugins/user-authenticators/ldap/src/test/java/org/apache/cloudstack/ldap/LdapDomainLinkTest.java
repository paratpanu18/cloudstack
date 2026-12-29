// Licensed to the Apache Software Foundation (ASF) under one
// or more contributor license agreements.  See the NOTICE file
// distributed with this work for additional information
// regarding copyright ownership.  The ASF licenses this file
// to you under the Apache License, Version 2.0 (the
// "License"); you may not use this file except in compliance
// with the License.  You may obtain a copy of the License at
//
//   http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.
package org.apache.cloudstack.ldap;

import com.cloud.domain.DomainVO;
import com.cloud.domain.dao.DomainDao;
import com.cloud.exception.InvalidParameterValueException;
import com.cloud.exception.PermissionDeniedException;
import com.cloud.user.Account;
import com.cloud.user.AccountManager;
import com.cloud.user.User;
import org.apache.cloudstack.api.response.LinkDomainToLdapResponse;
import org.apache.cloudstack.context.CallContext;
import org.apache.cloudstack.ldap.dao.LdapTrustMapDao;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockedStatic;
import org.mockito.Mockito;
import org.mockito.junit.MockitoJUnitRunner;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@RunWith(MockitoJUnitRunner.class)
public class LdapDomainLinkTest {
    private static final long DOMAIN_ID = 15L;
    private static final long LINK_ID = 32L;

    @Mock
    private DomainDao domainDao;
    @Mock
    private DomainVO domain;
    @Mock
    private LdapTrustMapDao ldapTrustMapDao;
    private MockedStatic<LdapConfiguration> ldapConfigurationMock;
    @Mock
    private AccountManager accountManager;
    @Mock
    private Account caller;
    @Mock
    private User user;
    @Mock
    private LdapTrustMapVO existingLink;

    @InjectMocks
    private LdapManagerImpl ldapManager = new LdapManagerImpl();

    @Before
    public void setUp() {
        CallContext.register(user, caller);
        ldapConfigurationMock = Mockito.mockStatic(LdapConfiguration.class);
        when(domainDao.findById(DOMAIN_ID)).thenReturn(domain);
    }

    @After
    public void tearDown() {
        if (ldapConfigurationMock != null) {
            ldapConfigurationMock.close();
        }
        CallContext.unregister();
    }

    @Test
    public void listsStoredGroupAndAccountType() {
        when(domain.getUuid()).thenReturn("domain-uuid");
        when(ldapTrustMapDao.findByDomainId(DOMAIN_ID)).thenReturn(
                new LdapTrustMapVO(DOMAIN_ID, LdapManager.LinkType.GROUP, "students", Account.Type.NORMAL, 0L));

        LinkDomainToLdapResponse response = ldapManager.listDomainLdapLink(DOMAIN_ID);

        verify(accountManager).checkAccess(caller, domain);
        assertEquals("domain-uuid", response.getDomainId());
        assertEquals("GROUP", response.getType());
        assertEquals("students", response.getLdapDomain());
        assertEquals(0, response.getAccountType());
    }

    @Test
    public void readsAnUnlinkedDomain() {
        assertNull(ldapManager.listDomainLdapLink(DOMAIN_ID));
    }

    @Test
    public void updatesTheExistingDomainMappingInPlace() {
        LdapTrustMapVO update = new LdapTrustMapVO();
        ldapConfigurationMock.when(() -> LdapConfiguration.getBaseDn(DOMAIN_ID)).thenReturn("dc=example,dc=test");
        when(ldapTrustMapDao.findByDomainId(DOMAIN_ID)).thenReturn(existingLink);
        when(existingLink.getId()).thenReturn(LINK_ID);
        when(ldapTrustMapDao.createForUpdate(LINK_ID)).thenReturn(update);
        when(ldapTrustMapDao.update(LINK_ID, update)).thenReturn(true);

        LinkDomainToLdapResponse response = ldapManager.updateDomainLdapLink(DOMAIN_ID, "OU", " staff ", 2, null);

        verify(ldapTrustMapDao).update(LINK_ID, update);
        assertEquals("OU", response.getType());
        assertEquals("staff", response.getLdapDomain());
        assertEquals(2, response.getAccountType());
        assertEquals(0L, response.getRoleId());
    }

    @Test(expected = InvalidParameterValueException.class)
    public void updateDoesNotRecreateARemovedLink() {
        ldapConfigurationMock.when(() -> LdapConfiguration.getBaseDn(DOMAIN_ID)).thenReturn("dc=example,dc=test");
        ldapManager.updateDomainLdapLink(DOMAIN_ID, "GROUP", "staff", 2, null);
    }

    @Test
    public void unlinksOnlyTheDomainMapping() {
        when(ldapTrustMapDao.findByDomainId(DOMAIN_ID)).thenReturn(existingLink);
        when(existingLink.getId()).thenReturn(LINK_ID);
        when(ldapTrustMapDao.expunge(LINK_ID)).thenReturn(true);

        ldapManager.unlinkDomainFromLdap(DOMAIN_ID);

        verify(accountManager).checkAccess(caller, domain);
        verify(ldapTrustMapDao).findByDomainId(DOMAIN_ID);
        verify(ldapTrustMapDao).expunge(LINK_ID);
    }

    @Test(expected = PermissionDeniedException.class)
    public void deniesUnlinkOutsideTheCallersDomain() {
        doThrow(new PermissionDeniedException("Out of scope")).when(accountManager).checkAccess(caller, domain);
        try {
            ldapManager.unlinkDomainFromLdap(DOMAIN_ID);
        } finally {
            verifyNoInteractions(ldapTrustMapDao);
        }
    }
}
